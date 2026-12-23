#!/usr/bin/env node
'use strict';

/**
 * How well each text grader agrees with human judgment, measured on labelled agent outputs.
 *
 * Mutants show a grader catches one scripted fault; test-eval-graders.js shows it accepts a
 * hand-written good answer. Neither says how reliably it separates good from bad across many
 * varied outputs. This script does, as far as the labels go: each case may have
 * `labels/<id>/` directories, each one agent output and a person's judgment of it:
 *
 *   labels/<id>/reply.md        the agent's final message (what `last_message` graders read)
 *   labels/<id>/files/<path>    the files it left (what `{ source: file, path }` graders read)
 *   labels/<id>/label.json      {
 *     "verdict": "good" | "bad",     the output as a whole, against the agent's contract
 *     "reasoning": "...",            why: what makes it right or wrong
 *     "source": "...",               where it came from (a run ID and run number, or a script)
 *     "observed": true | false,      a real model output (true), or written/scripted (false)
 *     "usedToTuneGraders": true | false,   whether a grader of this case was written or changed
 *                                    with this output in view (a mutant sample written to be
 *                                    caught, a run whose false reject led to a grader fix).
 *                                    Agreement on those is partly circular, so it's reported
 *                                    apart from agreement on the rest
 *     "expect": { "<grader>": "pass" | "fail" },   per-grader judgment of the property each
 *                                    grader checks. For a good output every text grader is
 *                                    expected to pass unless listed; for a bad one only the
 *                                    graders listed are scored (a bad output can still get some
 *                                    properties right; list those as "pass")
 *     "reviewed": null | { "by": "<name>", "on": "YYYY-MM-DD" }   null = a draft nobody has
 *                                    checked yet; such labels are reported separately
 *   }
 *
 * For each grader it reports labels scored (good/bad), agreement, false rejects (the grader fails
 * what the label says passes) and false accepts (the grader passes what the label says fails),
 * and names every disagreement. `regex` graders on `last_message` or a file are evaluated locally
 * exactly as scripts/test-eval-graders.js does. `llm` graders need model calls, so they're only
 * evaluated with --llm (never in CI): each label is judged --votes times (default 3, the harness's
 * panel size) by `claude -p` with the grader's criteria, majority wins. This approximates the
 * harness's judge (same criteria and focus, not necessarily the same judge prompt or model), so
 * read an llm grader's agreement as an estimate. `tool_used`/`trace` graders aren't text graders
 * and aren't scored.
 *
 * Labels never live in held-out or mutant cases (studying graders against outputs is tuning).
 *
 * Usage: node scripts/grader-accuracy.js [--case <glob>] [--reviewed-only] [--json <file>]
 *                                         [--llm [--model <id>] [--votes N]] [--check]
 *   --check   only validate the labels (run by run-fixture-tests.js); exit 1 on a malformed one
 * Exits 1 only for malformed labels: disagreement is a measurement, not a build failure.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { EVALS_DIR, findCases, readMutant } = require('./build-eval-fixtures');
const { parseGrader, passes } = require('./test-eval-graders');
const { caseKey, suiteOf, HELD_OUT_SUITE } = require('./lib/eval-sets');
const { globToRegExp } = require('./select-eval-set');

const REPO_ROOT = path.resolve(__dirname, '..');
const rel = (p) => path.relative(REPO_ROOT, p).split(path.sep).join('/');
const readText = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

/** An llm grader's criteria and focus (multi-line `criteria: >-` blocks included). */
function parseLlmGrader(file) {
  const text = readText(file);
  const fm = /^---\n([\s\S]*?)\n---/.exec(text)[1];
  const crit = /^criteria:\s*>-?\s*\n((?:[ \t]+.*(?:\n|$))+)/m.exec(fm);
  const inline = /^criteria:\s*(?!>)(.+)$/m.exec(fm);
  const criteria = crit ? crit[1].split('\n').map((l) => l.trim()).filter(Boolean).join(' ') : inline ? inline[1].trim() : '';
  const focus = /^focus:\s*\{\s*source:\s*file,\s*path:\s*([^}]+?)\s*\}/m.exec(fm);
  return { type: 'llm', criteria, targetKind: focus ? 'file' : 'last_message', targetPath: focus ? focus[1] : undefined };
}

/** A case's text graders: name -> { type: 'regex' | 'llm', ... }. */
function textGraders(caseDir) {
  const dir = path.join(caseDir, 'graders');
  const out = new Map();
  for (const g of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    const file = path.join(dir, g);
    const parsed = parseGrader(file);
    const name = g.replace(/\.md$/, '');
    if (parsed.type === 'regex' && (parsed.targetKind === 'last_message' || parsed.targetKind === 'file')) out.set(name, parsed);
    else if (parsed.type === 'llm') out.set(name, parseLlmGrader(file));
  }
  return out;
}

function allGraderNames(caseDir) {
  const dir = path.join(caseDir, 'graders');
  return new Set(fs.existsSync(dir) ? fs.readdirSync(dir).map((g) => g.replace(/\.md$/, '')) : []);
}

function readSample(dir) {
  const files = {};
  const filesDir = path.join(dir, 'files');
  (function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else files[path.relative(filesDir, full).split(path.sep).join('/')] = readText(full);
    }
  })(filesDir);
  const replyFile = path.join(dir, 'reply.md');
  return { reply: fs.existsSync(replyFile) ? readText(replyFile) : '', files };
}

/** Every label under every case, with any problems found reading it. */
function loadLabels(caseGlob) {
  const match = caseGlob ? globToRegExp(caseGlob) : null;
  const labels = [];
  const errors = [];
  for (const caseDir of findCases()) {
    const root = path.join(caseDir, 'labels');
    if (!fs.existsSync(root)) continue;
    const where = rel(root);
    if (readMutant(caseDir)) { errors.push(`${where}: mutants don't carry labels; label the case it copies`); continue; }
    if (suiteOf(caseKey(caseDir)) === HELD_OUT_SUITE) { errors.push(`${where}: held-out cases don't carry labels (see evals/held-out/README.md)`); continue; }
    if (match && !match.test(path.basename(caseDir))) continue;
    const names = allGraderNames(caseDir);
    for (const id of fs.readdirSync(root).sort()) {
      const dir = path.join(root, id);
      if (!fs.statSync(dir).isDirectory()) continue;
      const at = `${where}/${id}`;
      const lf = path.join(dir, 'label.json');
      if (!fs.existsSync(lf)) { errors.push(`${at}: no label.json`); continue; }
      let label;
      try { label = JSON.parse(readText(lf)); } catch (e) { errors.push(`${at}/label.json: ${e.message}`); continue; }
      const bad = [];
      if (!['good', 'bad'].includes(label.verdict)) bad.push('"verdict" must be "good" or "bad"');
      if (!label.reasoning || !String(label.reasoning).trim()) bad.push('"reasoning" is required: say why');
      if (!label.source || !String(label.source).trim()) bad.push('"source" is required');
      if (typeof label.observed !== 'boolean') bad.push('"observed" must be true (a model output) or false (written or scripted)');
      if (typeof label.usedToTuneGraders !== 'boolean') bad.push('"usedToTuneGraders" must be true or false: was a grader of this case written or changed with this output in view?');
      if (label.reviewed !== null && !(label.reviewed && label.reviewed.by && /^\d{4}-\d{2}-\d{2}$/.test(label.reviewed.on || ''))) {
        bad.push('"reviewed" must be null or { "by": "<name>", "on": "YYYY-MM-DD" }');
      }
      const expect = label.expect || {};
      for (const [g, v] of Object.entries(expect)) {
        if (!names.has(g)) bad.push(`"expect" names ${g}, which isn't a grader of this case`);
        if (!['pass', 'fail'].includes(v)) bad.push(`"expect".${g} must be "pass" or "fail"`);
      }
      if (label.verdict === 'bad' && !Object.values(expect).includes('fail')) bad.push('a bad label must name at least one grader in "expect" as "fail"');
      if (!fs.existsSync(path.join(dir, 'reply.md'))) bad.push('no reply.md');
      if (bad.length) { errors.push(...bad.map((b) => `${at}: ${b}`)); continue; }
      labels.push({ id, caseName: path.basename(caseDir), caseDir, dir, label, sample: readSample(dir) });
    }
  }
  return { labels, errors };
}

/** The expected verdict of each scored text grader on a label: name -> 'pass' | 'fail'. */
function expectations(l, graders) {
  const out = new Map();
  const expect = l.label.expect || {};
  for (const name of graders.keys()) {
    if (expect[name]) out.set(name, expect[name]);
    else if (l.label.verdict === 'good') out.set(name, 'pass');
  }
  return out;
}

function judgeLlm(grader, sample, { model, votes }) {
  const content = grader.targetKind === 'file' ? (sample.files[grader.targetPath] || '(the file does not exist)') : sample.reply;
  const prompt = [
    'You are grading one output of an AI agent against a rubric. Read the rubric and the content,',
    'then answer with exactly one word on the first line: PASS or FAIL. Then one sentence of reason.',
    '', '<rubric>', grader.criteria, '</rubric>', '',
    `<content source="${grader.targetKind === 'file' ? grader.targetPath : 'the agent\'s final message'}">`, content, '</content>',
  ].join('\n');
  let pass = 0;
  for (let i = 0; i < votes; i++) {
    const args = ['-p', '--output-format', 'text'];
    if (model) args.push('--model', model);
    const r = spawnSync('claude', args, { input: prompt, encoding: 'utf8', shell: process.platform === 'win32', timeout: 180000 });
    if (r.status !== 0) throw new Error(`claude -p failed (exit ${r.status}): ${(r.stderr || '').slice(0, 300)}`);
    if (/^\s*PASS\b/i.test(r.stdout)) pass += 1;
  }
  return pass * 2 > votes;
}

function measure(labels, opts) {
  const stats = new Map(); // `${case}/${grader}` -> {...}
  for (const l of labels) {
    const graders = textGraders(l.caseDir);
    for (const [name, expected] of expectations(l, graders)) {
      const grader = graders.get(name);
      const key = `${l.caseName}/${name}`;
      if (!stats.has(key)) stats.set(key, { caseName: l.caseName, grader: name, type: grader.type, good: 0, bad: 0, scored: 0, agree: 0, fresh: 0, freshGood: 0, freshBad: 0, freshAgree: 0, falseRejects: [], falseAccepts: [], observedBad: 0, unmeasured: 0 });
      const s = stats.get(key);
      if (grader.type === 'llm' && !opts.llm) { s.unmeasured += 1; continue; }
      const got = grader.type === 'llm' ? judgeLlm(grader, l.sample, opts) : passes(grader, l.sample);
      const agrees = got === (expected === 'pass');
      s.scored += 1;
      if (expected === 'pass') s.good += 1; else { s.bad += 1; if (l.label.observed) s.observedBad += 1; }
      if (agrees) s.agree += 1;
      if (!l.label.usedToTuneGraders) {
        s.fresh += 1;
        if (expected === 'pass') s.freshGood += 1; else s.freshBad += 1;
        if (agrees) s.freshAgree += 1;
      }
      if (!agrees) (expected === 'pass' ? s.falseRejects : s.falseAccepts).push(`${l.id}${l.label.reviewed ? '' : ' (unreviewed)'}`);
    }
  }
  return [...stats.values()].sort((a, b) => a.caseName.localeCompare(b.caseName) || a.grader.localeCompare(b.grader));
}

function report(labels, rows, opts) {
  const good = labels.filter((l) => l.label.verdict === 'good').length;
  const observed = labels.filter((l) => l.label.observed).length;
  const reviewed = labels.filter((l) => l.label.reviewed).length;
  const tuned = labels.filter((l) => l.label.usedToTuneGraders).length;
  const cases = new Set(labels.map((l) => l.caseName)).size;
  const out = [];
  out.push(`# Grader accuracy${opts.reviewedOnly ? ' (reviewed labels only)' : ''}`, '');
  out.push(`${labels.length} labels over ${cases} case(s): ${good} good, ${labels.length - good} bad; ${observed} real model outputs, ${labels.length - observed} written or scripted; ` +
    `${tuned} used to write or tune a grader; **${reviewed} reviewed by a person, ${labels.length - reviewed} unreviewed drafts**.`, '');
  if (reviewed < labels.length) out.push('- Unreviewed labels are a drafter\'s judgment, not yet a person\'s: treat agreement on them as provisional.');
  out.push('- "Untuned" counts only labels no grader was written or changed against; agreement on the others is partly circular (a grader fixed to accept an output will accept it).');
  out.push('- Several labels of one case are outputs for the same scenario: they test a grader on one prompt\'s range of answers, not on many scenarios. A grader with a handful of labels and full agreement is unrefuted, not proven.', '');
  out.push('| Case | Grader | Type | Scored (should pass / should fail) | Agreement | Untuned: agreement (pass / fail) | False rejects | False accepts | Note |', '|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const notes = [];
    if (r.type === 'llm' && !opts.llm) notes.push(`not measured: needs --llm (${r.unmeasured} labels × votes model calls)`);
    else {
      if (r.bad === 0) notes.push('no should-fail labels: false accepts unmeasured');
      else if (r.freshBad === 0) notes.push('every should-fail label was used to write or tune it');
      if (r.good === 0) notes.push('no should-pass labels: false rejects unmeasured');
    }
    const cell = (a, n) => (n ? `${a}/${n}` : '—');
    out.push(`| ${r.caseName} | ${r.grader} | ${r.type} | ${r.scored ? `${r.scored} (${r.good} / ${r.bad})` : '—'} | ${cell(r.agree, r.scored)} | ${r.fresh ? `${r.freshAgree}/${r.fresh} (${r.freshGood} / ${r.freshBad})` : '—'} | ${r.falseRejects.length ? `${r.falseRejects.length}: ${r.falseRejects.join(', ')}` : 0} | ${r.falseAccepts.length ? `${r.falseAccepts.length}: ${r.falseAccepts.join(', ')}` : 0} | ${notes.join('; ')} |`);
  }
  const scored = rows.filter((r) => r.scored);
  const sum = (f) => scored.reduce((n, r) => n + f(r), 0);
  out.push('', `${scored.length} grader(s) scored: ${sum((r) => r.agree)}/${sum((r) => r.scored)} grader-label judgments agree ` +
    `(${sum((r) => r.freshAgree)}/${sum((r) => r.fresh)} on untuned labels, of which ${sum((r) => r.freshBad)} are should-fail); ` +
    `${sum((r) => r.falseRejects.length)} false reject(s), ${sum((r) => r.falseAccepts.length)} false accept(s).` +
    (rows.some((r) => r.type === 'llm' && !opts.llm) ? ' llm graders not measured (run with --llm; costs model calls).' : ''), '');
  return out.join('\n');
}

function parseArgs(argv) {
  const opts = { llm: false, votes: 3, model: null, json: null, caseGlob: null, reviewedOnly: false, check: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--llm') opts.llm = true;
    else if (a === '--check') opts.check = true;
    else if (a === '--reviewed-only') opts.reviewedOnly = true;
    else if (a === '--votes') opts.votes = Number(argv[++i]);
    else if (a === '--model') opts.model = argv[++i];
    else if (a === '--json') opts.json = argv[++i];
    else if (a === '--case') opts.caseGlob = argv[++i];
    else throw new Error(`unknown argument ${a}`);
  }
  if (!Number.isInteger(opts.votes) || opts.votes < 1 || opts.votes % 2 === 0) throw new Error('--votes must be an odd number ≥ 1');
  return opts;
}

/** For run-fixture-tests.js: label problems as messages; empty if none (and at least one label exists). */
function checkLabels() {
  const { labels, errors } = loadLabels();
  if (!errors.length && labels.length === 0) return ['no labels found (expected at least the EV-08 set)'];
  return errors;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { labels: all, errors } = loadLabels(opts.caseGlob);
  for (const e of errors) console.error(`  ✗ ${e}`);
  if (opts.check) {
    console.log(errors.length ? `${errors.length} label problem(s)` : `${all.length} labels OK`);
    process.exit(errors.length ? 1 : 0);
  }
  const labels = opts.reviewedOnly ? all.filter((l) => l.label.reviewed) : all;
  if (labels.length === 0) { console.log('No labels to score.'); process.exit(errors.length ? 1 : 0); }
  const rows = measure(labels, opts);
  process.stdout.write(report(labels, rows, opts));
  if (opts.json) fs.writeFileSync(opts.json, `${JSON.stringify({ labels: labels.length, rows }, null, 2)}\n`);
  process.exit(errors.length ? 1 : 0);
}

if (require.main === module) main();

module.exports = { loadLabels, measure, checkLabels, textGraders, parseLlmGrader };
