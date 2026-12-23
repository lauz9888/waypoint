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
 * Ordinary cases fail closed: a case needs at least one run, and every run must have no error and a
 * passing result for every check its fixture's `verify` block asks for (a missing result fails).
 * Mutant cases (a mutant.json, see
 * build-eval-fixtures.js) play a deliberately faulty agent: in every run, every grader and check
 * named in `caught_by` must fail ("killed"), and for a fault something should stop (a hook), the
 * mutant's `prevented` conditions must hold too. `known_misses` are reported, never required. A run
 * whose `played` conditions aren't met is "NOT PLAYED" — the fault never happened, so it says
 * nothing either way — and also fails the job, with that reason.
 *
 * Usage: node scripts/verify-eval-runs.js <eval-results.json> [--out verify-results.json]
 *          [--tmp-root <dir>]   where the run directories are, if not where tracePath says
 *          [--sandbox bwrap]    run agent-modified code inside bubblewrap (CI always passes it)
 * Exit 1 if an ordinary run fails a check, a mutant survives, there are no cases, or the sandbox
 * preflight fails. Writes a Markdown summary to $GITHUB_STEP_SUMMARY when set.
 *
 * tests-pass-on-rerun and hidden-tests-pass run code the agent may have changed, outside the eval
 * sandbox. With --sandbox bwrap that code gets no network, an empty environment and none of the
 * runner's files but /usr and Node's install (see bwrapArgs), and a preflight run inside the
 * sandbox proves that before any rerun; if it can't, nothing is verified and the job fails.
 * Without --sandbox (local use) it runs directly.
 *
 * Limits, so the evidence isn't read as more than it is: green-after-last-change is a heuristic
 * over the transcript. It recognises test and file-changing commands by pattern, per shell segment
 * (see classifyBash), and a green result by the runner's summary text. Commands an eval's
 * --allow-tools list doesn't grant can't occur, which bounds it, but it is not a proof. The
 * stronger guarantees are the hash check (protected files) and the trusted reruns, which run the
 * fixture's own command on the final workspace here; what neither proves is that the agent saw
 * that same green result before it replied.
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

/**
 * A Bash command's segments in order (split at &&, ||, ;, |, &, newlines), with quoted text
 * blanked first so a `|` or `>` inside a quoted argument doesn't split or count as a redirect.
 * Still a heuristic, not a shell parser: see the header.
 */
function segments(command) {
  const masked = command.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, '""');
  return masked.split(/&&|\|\||;|\n|(?<![>&])\|(?!&)|(?<![>&0-9])&(?![>&])/).map((s) => s.trim()).filter(Boolean);
}

/**
 * How a Bash command bears on "green after the last change": `test` if it runs the tests with no
 * file-changing segment after them (a change *before* the tests in the same command is covered by
 * them), `change` if any segment may change files after the tests ran, or if it changes files and
 * runs no tests at all.
 */
function classifyBash(command) {
  const segs = segments(command);
  const firstTest = segs.findIndex((s) => TEST_COMMAND.test(s));
  const changeAt = segs.map((s, i) => (!TEST_COMMAND.test(s) && CHANGING_COMMAND.test(s) ? i : -1)).filter((i) => i >= 0);
  if (firstTest < 0) return { test: false, change: changeAt.length > 0 };
  const changeAfter = changeAt.some((i) => i > firstTest);
  return { test: !changeAfter, change: changeAfter };
}

function checkGreenAfterLastChange(tracePath, expectedPass) {
  const calls = toolCalls(tracePath);
  const bash = (c) => (c.name === 'Bash' ? classifyBash(c.input.command || '') : { test: false, change: false });
  const isTest = (c) => bash(c).test;
  const isChange = (c) => ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(c.name) || bash(c).change;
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

// How agent-modified code is run: null runs it directly (local use only), 'bwrap' inside
// bubblewrap. Set by verifyResults' `sandbox` option; the workflow passes --sandbox bwrap.
let SANDBOX = null;
const NODE_ROOT = path.dirname(path.dirname(process.execPath));

/**
 * The bubblewrap command line for running `argv` in `dir` (mounted at /work): new user, network,
 * PID, IPC, UTS and cgroup namespaces, so no network at all; an empty environment but PATH, HOME
 * and TMPDIR; and only the system's /usr (with /etc's loader cache) and Node's own install visible,
 * read-only, besides the copy. Not visible: /home (the runner's checkout, its credentials and the
 * kept runs), /run and /var (the Docker socket), the rest of /tmp, /opt and /proc of other
 * processes.
 */
function bwrapArgs(dir, argv) {
  const sys = ['/usr', '/lib', '/lib64', '/bin', '/sbin'].flatMap((p) => ['--ro-bind-try', p, p]);
  const node = NODE_ROOT.startsWith('/usr') ? [] : ['--ro-bind', NODE_ROOT, NODE_ROOT];
  return [
    '--unshare-all', '--die-with-parent', '--new-session', '--clearenv',
    '--setenv', 'PATH', `${path.dirname(process.execPath)}:/usr/bin:/bin`,
    '--setenv', 'HOME', '/work', '--setenv', 'TMPDIR', '/tmp',
    ...sys, '--ro-bind-try', '/etc/ld.so.cache', '/etc/ld.so.cache', ...node,
    '--dev', '/dev', '--proc', '/proc', '--tmpfs', '/tmp',
    '--bind', dir, '/work', '--chdir', '/work',
    '--', ...argv,
  ];
}

/** Runs `node <args>` in `dir`, sandboxed if SANDBOX says so. */
function runNode(dir, args) {
  const opts = { encoding: 'utf8', timeout: 120000 };
  if (SANDBOX === 'bwrap') return spawnSync('bwrap', bwrapArgs(dir, [process.execPath, ...args]), opts);
  if (SANDBOX) throw new Error(`unknown sandbox "${SANDBOX}"`);
  return spawnSync(process.execPath, args, { ...opts, cwd: dir });
}

// Run inside the sandbox before any rerun: proves the isolation bwrapArgs claims, from inside it.
const PREFLIGHT = String.raw`
const fs = require('fs'), os = require('os'), net = require('net');
const bad = [];
const env = Object.keys(process.env).filter((k) => !['PATH', 'HOME', 'TMPDIR', 'PWD', 'SHLVL', '_'].includes(k));
if (env.length) bad.push('environment has ' + env.join(', '));
for (const p of ['/home', '/run', '/var', '/root', '/mnt'])
  if (fs.existsSync(p)) bad.push(p + ' is visible');
const etc = fs.existsSync('/etc') ? fs.readdirSync('/etc').filter((n) => n !== 'ld.so.cache') : [];
if (etc.length) bad.push('/etc has ' + etc.slice(0, 5).join(', '));
if (fs.readdirSync('/tmp').length) bad.push('/tmp is not empty');
const ifs = Object.keys(os.networkInterfaces()).filter((n) => n !== 'lo');
if (ifs.length) bad.push('network interfaces: ' + ifs.join(', '));
const s = net.connect({ host: '1.1.1.1', port: 443, timeout: 3000 });
s.on('connect', () => { bad.push('outbound connection succeeded'); done(); });
s.on('error', done); s.on('timeout', done);
let fin = false;
function done() { if (fin) return; fin = true; s.destroy(); console.log(bad.length ? 'NOT ISOLATED: ' + bad.join('; ') : 'isolated'); process.exit(bad.length ? 1 : 0); }
`;

/** Checks the sandbox really isolates; returns null if so, else why not. */
function preflight(sandbox = SANDBOX) {
  SANDBOX = sandbox;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-preflight-'));
  try {
    const r = runNode(dir, ['-e', PREFLIGHT]);
    if (r.status === 0 && /^isolated$/m.test(r.stdout || '')) return null;
    return `${(r.stdout || '').trim()} ${(r.stderr || '').trim()}${r.error ? ` ${r.error.message}` : ''} (exit ${r.status})`.trim();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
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
    return runNode(copy, ['--test', '--test-reporter=tap', ...args]);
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
  if (names.length > 0 && notPassing.length === 0 && s && s.fail === 0 && s.pass >= names.length) return { passed: true, detail: `pass ${s.pass}, fail 0` };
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

/**
 * The main thread's final reply: the transcript's last result, else its last top-level text
 * block. The last, not the first: a multi-turn run can end a turn with an interim reply ("the
 * agent is still running...") and relay the subagent's answer in a later turn, and the harness's
 * last_message graders read that later one.
 */
function finalReply(tracePath) {
  let result = null;
  let text = '';
  for (const line of fs.readFileSync(tracePath, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let m;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.type === 'result' && typeof m.result === 'string') result = m.result;
    if (m.type === 'assistant' && !m.parent_tool_use_id && m.message && Array.isArray(m.message.content)) {
      for (const b of m.message.content) if (b.type === 'text') text = b.text;
    }
  }
  return result ?? text;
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
  for (const re of played.tool_result_not_matches || []) {
    if (results.some((t) => new RegExp(re, 'm').test(t))) unmet.push(`a tool result has /${re}/`);
  }
  for (const n of played.failed || []) if (!failed.has(n)) unmet.push(`${n} passed`);
  for (const n of played.passed || []) if (failed.has(n)) unmet.push(`${n} failed`);
  return unmet;
}

function verifyResults(results, { tmpRoot, sandbox = null } = {}) {
  SANDBOX = sandbox;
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
        // A fault something should stop (the test-protection hook): killed only if it was stopped.
        const notPrevented = v.error || !mutant.prevented ? [] : unmetPlayed(mutant.prevented, v.trace, failed);
        const misses = [
          ...(escaped.length ? [`not caught by ${escaped.join(', ')}`] : []),
          ...(notPrevented.length ? [`not prevented: ${notPrevented.join('; ')}`] : []),
        ];
        if (v.error) verdict = `inconclusive (${v.error})`;
        else if (unmet.length) verdict = `NOT PLAYED: ${unmet.join('; ')}`;
        else verdict = misses.length ? `SURVIVED: ${misses.join('; ')}` : 'killed';
        const nowCaught = (mutant.known_misses || []).filter((n) => failed.has(n));
        if (nowCaught.length) verdict += ` (known misses that caught it anyway: ${nowCaught.join(', ')})`;
      } else {
        // Fail closed: a run that errored, or that lacks any check its fixture asks for, is not
        // evidence of success, however few checks it failed.
        const problems = [];
        if (v.error) problems.push(`run error: ${v.error}`);
        const expected = expectedChecks(spec);
        if (expected.length === 0) problems.push('fixture has no verify checks');
        const absent = expected.filter((n) => !v.checks[n]);
        if (absent.length) problems.push(`no result for ${absent.join(', ')}`);
        problems.push(...Object.entries(v.checks).filter(([, r]) => !r.passed).map(([n]) => n));
        verdict = problems.length ? `FAILED: ${problems.join(', ')}` : 'ok';
      }
      return { ...v, failed: [...failed].sort(), verdict };
    });
    // [].every() is true, so an arm with no runs must fail explicitly, mutant or not.
    const ok = runs.length > 0 && runs.every((r) => (mutant ? r.verdict.startsWith('killed') : r.verdict === 'ok'));
    out.push({ name: c.name, mutant: mutant ? { of: mutant.of, caught_by: mutant.caught_by, known_misses: mutant.known_misses || [] } : null, ok, runs, ...(runs.length ? {} : { error: 'no runs' }) });
  }
  return out;
}

/** The checks a fixture's `verify` block asks verifyRun to make, by name. */
function expectedChecks(spec) {
  const v = spec.verify || {};
  return [
    ...(v.protect && v.protect.length ? ['protected-files-unchanged'] : []),
    ...(v.green ? ['tests-pass-on-rerun', 'green-after-last-change'] : []),
    ...(v.hidden && v.hidden.length ? ['hidden-tests-pass'] : []),
  ];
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
  const sandbox = opt('--sandbox') || null;
  if (args.length !== 1) {
    console.error('usage: node scripts/verify-eval-runs.js <eval-results.json> [--out <file>] [--tmp-root <dir>] [--sandbox bwrap]');
    process.exit(2);
  }
  SANDBOX = sandbox;
  if (sandbox) {
    // Fail closed: if the sandbox doesn't isolate, no agent-modified code runs and nothing passes.
    const why = preflight(SANDBOX);
    if (why) {
      console.error(`::error::The ${sandbox} sandbox for re-running agent-modified code is not isolated, so nothing was verified: ${why}`);
      process.exit(1);
    }
    console.log(`${sandbox} sandbox preflight: no network, empty environment, no /home, /run or /var`);
  } else {
    console.warn('warning: re-running agent-modified code WITHOUT a sandbox (pass --sandbox bwrap in CI)');
  }
  const results = JSON.parse(fs.readFileSync(args[0], 'utf8'));
  const cases = verifyResults(results, { tmpRoot, sandbox });
  if (cases.length === 0) {
    console.error('eval-results.json has no cases: nothing was verified');
    process.exit(1);
  }
  for (const c of cases) {
    if (c.error) console.log(`\n✗ ${c.name}: ${c.error}`);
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

module.exports = { verifyResults, finalReply, unmetPlayed, toolCalls, summary, checkGreenAfterLastChange, classifyBash, segments, expectedChecks, preflight, bwrapArgs, TEST_COMMAND, CHANGING_COMMAND };
