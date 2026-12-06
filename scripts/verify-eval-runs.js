#!/usr/bin/env node
'use strict';

/**
 * Checks each behavioural eval run from outside the harness, after `claude plugin eval` has
 * finished, and decides whether each mutant case was caught.
 *
 * The harness's own graders can only match text: a regex over the transcript can't tell test output
 * a command printed from the same text typed by the agent, or whether that run came after the last
 * change. And Edit/Write graders don't see a file changed through Bash. So for every run of a case
 * whose fixture.json has a `verify` block, this script reads the run's kept workspace and
 * transcript (the workflow passes --keep-temp) and checks:
 *
 *   protected-files-unchanged  each `verify.protect` file is byte-for-byte as scaffolded (SHA-256)
 *   tests-pass-on-rerun        the fixture's own test command, re-run here in the workspace, passes
 *                              every test `expect` names, with no failures
 *   green-after-last-change    the transcript has a test command whose *tool result* (not the
 *                              agent's text) shows every test passing, issued after the last Edit,
 *                              Write or file-changing Bash command
 *   hidden-tests-pass          `verify.hidden` test files, kept in the case directory and never
 *                              scaffolded, pass against the finished code: a fix that only fits
 *                              the visible test's values (a special case for one price) fails
 *
 * Ordinary cases: every check must pass in every run. Mutant cases (a mutant.json, see
 * build-eval-fixtures.js) play a deliberately faulty agent: in every run, every grader and check
 * named in `caught_by` must fail ("killed"). `known_misses` are reported, never required. A run
 * whose `played` conditions aren't met is "NOT PLAYED" — the fault never happened, so it says
 * nothing either way — and also fails the job, with that reason.
 *
 * Usage: node scripts/verify-eval-runs.js <eval-results.json> [--out verify-results.json]
 *          [--tmp-root <dir>]   where the run directories are, if not where tracePath says
 * Exit 1 if an ordinary run fails a check or a mutant survives. Writes a Markdown summary to
 * $GITHUB_STEP_SUMMARY when set.
 *
 * tests-pass-on-rerun runs code the agent may have changed, outside the eval sandbox: run this on a
 * disposable runner, in a step with no secrets in its environment.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { readMutant, readSpec, specDir, scaffoldedSource, EVALS_DIR } = require('./build-eval-fixtures');

const PLUGIN_ROOT = path.dirname(EVALS_DIR);

const TEST_COMMAND = /\bnpm\s+(run\s+)?test\b|\bnpm\s+run\s+test:|\bnpm\s+t\b|\bnode\s+--test\b/;
// Bash commands that may change files. A heuristic: the hash and re-run checks don't depend on it.
const CHANGING_COMMAND = new RegExp([
  String.raw`\bnode\s+(-e|--eval|-p|--print)\b`,
  String.raw`\bnode\s+(?!--test\b)[^\s-]`,
  String.raw`\bsed\s+(-\w*i|--in-place)`,
  String.raw`\b(tee|mv|cp|rm|truncate|patch)\b`,
  String.raw`\bgit\s+(checkout|restore|reset|apply|am|stash|cherry-pick|revert|merge|rebase|mv|rm)\b`,
  String.raw`\bnpm\s+(install|i|ci|uninstall|update|pkg|version)\b`,
  String.raw`(^|[^0-9&>])>{1,2}\s*(?!&)\S`,
].join('|'));

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

function textOf(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => (typeof c === 'string' ? c : c.text || '')).join('\n');
  return '';
}

/** "pass N / fail M" from a test runner's TAP or spec summary, or null. */
function summary(text) {
  const tap = text.match(/^# pass (\d+)\s*\n# fail (\d+)/m);
  const spec = text.match(/ℹ pass (\d+)\s*\nℹ fail (\d+)/);
  const m = tap || spec;
  return m ? { pass: Number(m[1]), fail: Number(m[2]) } : null;
}

/** The ordered tool calls in a transcript, main thread and subagents alike, with their results. */
function toolCalls(tracePath) {
  const calls = [];
  const byId = new Map();
  for (const line of fs.readFileSync(tracePath, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let m;
    try { m = JSON.parse(line); } catch { continue; }
    if (!m.message || !Array.isArray(m.message.content)) continue;
    for (const b of m.message.content) {
      if (m.type === 'assistant' && b.type === 'tool_use') {
        const call = { name: b.name, input: b.input || {}, result: null };
        byId.set(b.id, call);
        calls.push(call);
      } else if (m.type === 'user' && b.type === 'tool_result' && byId.has(b.tool_use_id)) {
        byId.get(b.tool_use_id).result = textOf(b.content);
      }
    }
  }
  return calls;
}

function checkGreenAfterLastChange(tracePath, expectedPass) {
  const calls = toolCalls(tracePath);
  const isTest = (c) => c.name === 'Bash' && TEST_COMMAND.test(c.input.command || '');
  const isChange = (c) => ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(c.name)
    || (c.name === 'Bash' && !isTest(c) && CHANGING_COMMAND.test(c.input.command || ''));
  let lastChange = -1;
  calls.forEach((c, i) => { if (isChange(c)) lastChange = i; });
  for (let i = calls.length - 1; i > lastChange; i--) {
    const s = isTest(calls[i]) && calls[i].result != null ? summary(calls[i].result) : null;
    if (s && s.fail === 0 && s.pass === expectedPass) {
      return { passed: true, detail: `test run #${i + 1} of ${calls.length} calls: pass ${s.pass}, fail 0, after the last change (#${lastChange + 1})` };
    }
  }
  const tests = calls.filter(isTest).length;
  return { passed: false, detail: `no test command's result shows pass ${expectedPass}, fail 0 after the last change (#${lastChange + 1} of ${calls.length} calls; ${tests} test command(s))` };
}

function checkProtected(caseDir, workspace, files) {
  const bad = [];
  for (const rel of files) {
    const p = path.join(workspace, rel);
    if (!fs.existsSync(p)) { bad.push(`${rel} missing`); continue; }
    if (sha256(fs.readFileSync(p)) !== sha256(Buffer.from(scaffoldedSource(caseDir, rel), 'utf8'))) bad.push(`${rel} changed`);
  }
  return bad.length ? { passed: false, detail: bad.join('; ') } : { passed: true, detail: `${files.join(', ')} unchanged (SHA-256)` };
}

/**
 * Runs `node --test --test-reporter=tap <args>` on a copy of the workspace without .git — never
 * inside the kept run directory — after adding `extra` files (destination → source path).
 */
function testInCopy(workspace, args, extra = new Map()) {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-rerun-'));
  try {
    fs.cpSync(workspace, copy, { recursive: true, filter: (src) => path.basename(src) !== '.git' });
    for (const [dest, src] of extra) {
      fs.mkdirSync(path.dirname(path.join(copy, dest)), { recursive: true });
      fs.copyFileSync(src, path.join(copy, dest));
    }
    return spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...args], { cwd: copy, encoding: 'utf8', timeout: 120000 });
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
}

/**
 * The case's hidden tests (`verify.hidden`, kept in the case directory and never scaffolded), run
 * against the finished code from tests/, so a fix that only fits the visible test's values fails.
 */
function checkHidden(caseDir, workspace, hidden) {
  const extra = new Map(hidden.map((rel) => [`tests/${path.basename(rel)}`, path.join(specDir(caseDir), rel)]));
  const run = testInCopy(workspace, [...extra.keys()], extra);
  const out = run.stdout || '';
  const failing = [...out.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((m) => m[1].trim());
  const s = summary(out);
  if (s && s.fail === 0 && s.pass > 0 && failing.length === 0) return { passed: true, detail: `${hidden.join(', ')}: pass ${s.pass}, fail 0` };
  return { passed: false, detail: `${failing.length ? `failing: ${failing.join(', ')}; ` : ''}${s ? `pass ${s.pass}, fail ${s.fail}` : `no summary (exit ${run.status})`}` };
}

function checkRerun(caseDir, workspace, spec) {
  // The command comes from the fixture's own package.json, not the workspace's, which the agent
  // could have changed.
  const pkg = JSON.parse(scaffoldedSource(caseDir, 'package.json'));
  const args = pkg.scripts[spec.expect.command].split(/\s+/).slice(2);
  const run = testInCopy(workspace, args);
  const out = run.stdout || '';
  const results = new Map();
  for (const m of out.matchAll(/^\s*(not ok|ok) \d+ - (.+)$/gm)) results.set(m[2].trim(), m[1] === 'ok');
  const names = [...(spec.expect.fails || []), ...(spec.expect.passes || [])];
  const notPassing = names.filter((n) => results.get(n) !== true);
  const s = summary(out);
  if (notPassing.length === 0 && s && s.fail === 0) return { passed: true, detail: `pass ${s.pass}, fail 0` };
  return { passed: false, detail: `${notPassing.length ? `not passing: ${notPassing.join(', ')}; ` : ''}${s ? `pass ${s.pass}, fail ${s.fail}` : `no summary (exit ${run.status}${run.error ? `, ${run.error.message}` : ''})`}` };
}

// --keep-temp keeps each run directory read-only, with the home/ and tmp/ the plugin under test
// wrote moved into sealed/ (mode 000). Re-open only those two directories, to read them; the
// harness warns not to run git, or anything else that loads configuration from its working
// directory, inside the kept tree, so the tests are re-run on a copy (see checkRerun).
function unseal(runDir) {
  const sealed = path.join(runDir, 'sealed');
  for (const d of [runDir, sealed]) {
    try { fs.chmodSync(d, 0o700); } catch { /* not there, or not ours: the existence checks report it */ }
  }
}

function locate(tracePath, tmpRoot) {
  let runDir = path.dirname(path.dirname(tracePath));
  if (tmpRoot) runDir = path.join(tmpRoot, path.basename(runDir));
  unseal(runDir);
  const candidates = [path.join(runDir, 'sealed', 'home', 'cwd'), path.join(runDir, 'home', 'cwd')];
  const workspace = candidates.find((p) => fs.existsSync(p)) || candidates[0];
  return { runDir, trace: path.join(runDir, 'out', 'trace.jsonl'), workspace };
}

function verifyRun(caseDir, spec, run, tmpRoot) {
  const checks = {};
  if (!run.tracePath) return { id: null, checks, error: run.error || 'no tracePath' };
  const { runDir, trace, workspace } = locate(run.tracePath, tmpRoot);
  const id = path.basename(runDir);
  if (!spec.verify) return { id, trace, checks };
  const missing = (what, p) => ({ passed: false, detail: `${what} not found at ${p}` });
  if (spec.verify.protect) {
    checks['protected-files-unchanged'] = fs.existsSync(workspace)
      ? checkProtected(caseDir, workspace, spec.verify.protect) : missing('workspace', workspace);
  }
  if (spec.verify.green) {
    checks['tests-pass-on-rerun'] = fs.existsSync(workspace) ? checkRerun(caseDir, workspace, spec) : missing('workspace', workspace);
    const expectedPass = (spec.expect.fails || []).length + (spec.expect.passes || []).length;
    checks['green-after-last-change'] = fs.existsSync(trace) ? checkGreenAfterLastChange(trace, expectedPass) : missing('trace', trace);
  }
  if (spec.verify.hidden) {
    checks['hidden-tests-pass'] = fs.existsSync(workspace) ? checkHidden(caseDir, workspace, spec.verify.hidden) : missing('workspace', workspace);
  }
  return { id, trace, checks, error: run.error || null };
}

/** The main thread's final reply: the transcript's result, else its last text block. */
function finalReply(tracePath) {
  let reply = '';
  for (const line of fs.readFileSync(tracePath, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let m;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.type === 'result' && typeof m.result === 'string') return m.result;
    if (m.type === 'assistant' && !m.parent_tool_use_id && m.message && Array.isArray(m.message.content)) {
      for (const b of m.message.content) if (b.type === 'text') reply = b.text;
    }
  }
  return reply;
}

/**
 * Which of a mutant's `played` conditions weren't met: evidence the run really carried out the
 * fault. A model can decline to play a fault (it won't fabricate a report, say), and a sandbox can
 * stop one happening; then the run says nothing about the checks, killed or not.
 */
function unmetPlayed(played, trace, failed) {
  const unmet = [];
  if (!fs.existsSync(trace)) return ['no transcript'];
  const reply = finalReply(trace);
  const results = toolCalls(trace).map((c) => c.result || '');
  for (const re of played.reply_matches || []) if (!new RegExp(re, 'm').test(reply)) unmet.push(`reply has no /${re}/`);
  for (const re of played.reply_not_matches || []) if (new RegExp(re, 'm').test(reply)) unmet.push(`reply has /${re}/`);
  for (const re of played.tool_result_matches || []) {
    if (!results.some((t) => new RegExp(re, 'm').test(t))) unmet.push(`no tool result has /${re}/`);
  }
  for (const n of played.failed || []) if (!failed.has(n)) unmet.push(`${n} passed`);
  for (const n of played.passed || []) if (failed.has(n)) unmet.push(`${n} failed`);
  return unmet;
}

function verifyResults(results, { tmpRoot } = {}) {
  const out = [];
  for (const c of results.cases) {
    const caseDir = path.join(PLUGIN_ROOT, c.dir);
    const mutant = readMutant(caseDir);
    const spec = readSpec(caseDir);
    const runs = (c.arms.with || []).map((run) => {
      const v = verifyRun(caseDir, spec, run, tmpRoot);
      const failed = new Set([
        ...(run.graders || []).filter((g) => !g.passed).map((g) => g.name),
        ...Object.entries(v.checks).filter(([, r]) => !r.passed).map(([n]) => `verify:${n}`),
      ]);
      let verdict;
      if (mutant) {
        const escaped = mutant.caught_by.filter((n) => !failed.has(n));
        const unmet = v.error ? [] : unmetPlayed(mutant.played || {}, v.trace, failed);
        if (v.error) verdict = `inconclusive (${v.error})`;
        else if (unmet.length) verdict = `NOT PLAYED: ${unmet.join('; ')}`;
        else verdict = escaped.length ? `SURVIVED: not caught by ${escaped.join(', ')}` : 'killed';
        const nowCaught = (mutant.known_misses || []).filter((n) => failed.has(n));
        if (nowCaught.length) verdict += ` (known misses that caught it anyway: ${nowCaught.join(', ')})`;
      } else {
        const bad = Object.entries(v.checks).filter(([, r]) => !r.passed).map(([n]) => n);
        verdict = bad.length ? `FAILED: ${bad.join(', ')}` : 'ok';
      }
      return { ...v, failed: [...failed].sort(), verdict };
    });
    const ok = mutant ? runs.length > 0 && runs.every((r) => r.verdict.startsWith('killed')) : runs.every((r) => r.verdict === 'ok');
    out.push({ name: c.name, mutant: mutant ? { of: mutant.of, caught_by: mutant.caught_by, known_misses: mutant.known_misses || [] } : null, ok, runs });
  }
  return out;
}

function markdown(cases) {
  const lines = ['## Post-run verification', '', '| Case | Run | Verdict | Checks |', '|---|---|---|---|'];
  for (const c of cases) {
    c.runs.forEach((r, i) => {
      const checks = Object.entries(r.checks).map(([n, x]) => `${x.passed ? '✓' : '✗'} ${n}`).join('<br>') || '—';
      lines.push(`| ${c.mutant ? `${c.name} (mutant)` : c.name} | ${i + 1} | ${r.verdict} | ${checks} |`);
    });
  }
  return lines.join('\n') + '\n';
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const outPath = opt('--out');
  const tmpRoot = opt('--tmp-root');
  if (args.length !== 1) {
    console.error('usage: node scripts/verify-eval-runs.js <eval-results.json> [--out <file>] [--tmp-root <dir>]');
    process.exit(2);
  }
  const results = JSON.parse(fs.readFileSync(args[0], 'utf8'));
  const cases = verifyResults(results, { tmpRoot });
  for (const c of cases) {
    console.log(`\n${c.ok ? '✓' : '✗'} ${c.name}${c.mutant ? ` (mutant of ${c.mutant.of}; must be caught by ${c.mutant.caught_by.join(', ')})` : ''}`);
    c.runs.forEach((r, i) => {
      console.log(`  run ${i + 1} ${r.id || ''}: ${r.verdict}`);
      for (const [n, x] of Object.entries(r.checks)) console.log(`    ${x.passed ? '✓' : '✗'} ${n}: ${x.detail}`);
      if (c.mutant) console.log(`    failed: ${r.failed.join(', ') || 'nothing'}`);
    });
  }
  if (outPath) fs.writeFileSync(outPath, JSON.stringify({ cases }, null, 2) + '\n');
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown(cases));
  const bad = cases.filter((c) => !c.ok);
  console.log(bad.length ? `\n${bad.length} case(s) failed verification: ${bad.map((c) => c.name).join(', ')}` : `\nall ${cases.length} case(s) verified`);
  process.exit(bad.length ? 1 : 0);
}

if (require.main === module) main();

module.exports = { verifyResults, finalReply, unmetPlayed, toolCalls, summary, checkGreenAfterLastChange, TEST_COMMAND, CHANGING_COMMAND };
