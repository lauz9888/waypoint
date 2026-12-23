#!/usr/bin/env node
'use strict';

/**
 * Tests the behavioural evals' deterministic text graders without a model, against samples:
 *
 *   - a case's hand-written good answers, `samples/<name>/reply.md` plus `samples/<name>/files/<path>`
 *     (the files the agent would leave, e.g. `.workflow/<slug>/requirements.md`): every `regex`
 *     grader whose target is `last_message` or a file must PASS on each of them, so a grader can't
 *     reject a correct answer;
 *   - a mutant's `sample.json` ({ reply, files: { <path>: <content> } }, exactly what its prompt
 *     makes it write and reply): every `regex` grader in its `caught_by` must FAIL on it, so the
 *     mutant would be killed by those graders whatever the model does around them.
 *
 * Only `regex` graders on `last_message` or `{ source: file, path }` are evaluated here; `llm`,
 * `tool_used` and `trace` graders need a real run, and are what the mutant suite on CI is for.
 * This mirrors the harness's matching as documented (a JavaScript RegExp with the grader's
 * `flags`; `match` absent = must be found, `not_contains` = must be absent, `count:N` = exactly N
 * matches). A file the sample doesn't provide reads as empty here; how the harness treats a missing
 * file target isn't documented, so samples always provide the files their graders read.
 *
 * Usage: node scripts/test-eval-graders.js        (exit 1 on any failure)
 */

const fs = require('fs');
const path = require('path');
const { EVALS_DIR, findCases, readMutant } = require('./build-eval-fixtures');

const REPO_ROOT = path.resolve(__dirname, '..');
const rel = (p) => path.relative(REPO_ROOT, p).split(path.sep).join('/');

/** A grader file's frontmatter, for the keys this script needs. */
function parseGrader(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const fm = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!fm) throw new Error(`${rel(file)}: no frontmatter`);
  const out = {};
  for (const line of fm[1].split('\n')) {
    const m = /^([a-z_]+):\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if (v.startsWith("'") && v.endsWith("'")) v = v.slice(1, -1).replace(/''/g, "'");
    else if (v.startsWith('"') && v.endsWith('"')) v = JSON.parse(v);
    out[m[1]] = v;
  }
  const target = out.target || 'last_message';
  const fileTarget = /^\{\s*source:\s*file,\s*path:\s*([^}]+?)\s*\}$/.exec(target);
  out.targetKind = fileTarget ? 'file' : target;
  if (fileTarget) out.targetPath = fileTarget[1];
  return out;
}

/** The case's graders this script can evaluate: name -> parsed grader. */
function textGraders(caseDir) {
  const dir = path.join(caseDir, 'graders');
  const out = new Map();
  for (const g of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    const grader = parseGrader(path.join(dir, g));
    if (grader.type === 'regex' && (grader.targetKind === 'last_message' || grader.targetKind === 'file')) {
      out.set(g.replace(/\.md$/, ''), grader);
    }
  }
  return out;
}

/** Whether a grader passes on a sample ({ reply, files }). */
function passes(grader, sample) {
  const text = grader.targetKind === 'file' ? (sample.files[grader.targetPath] || '') : sample.reply;
  const flags = (grader.flags || '').replace(/g/g, '');
  const match = grader.match || 'contains';
  if (match.startsWith('count:')) {
    return (text.match(new RegExp(grader.pattern, `${flags}g`)) || []).length === Number(match.slice(6));
  }
  const found = new RegExp(grader.pattern, flags).test(text);
  return match === 'not_contains' ? !found : found;
}

/** A case's hand-written samples: name -> { reply, files }. */
function goodSamples(caseDir) {
  const root = path.join(caseDir, 'samples');
  const out = new Map();
  for (const name of fs.existsSync(root) ? fs.readdirSync(root).sort() : []) {
    const dir = path.join(root, name);
    const replyFile = path.join(dir, 'reply.md');
    const files = {};
    const filesDir = path.join(dir, 'files');
    (function walk(d) {
      if (!fs.existsSync(d)) return;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, e.name);
        if (e.isDirectory()) walk(full);
        else files[path.relative(filesDir, full).split(path.sep).join('/')] = fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n');
      }
    })(filesDir);
    out.set(name, { reply: fs.existsSync(replyFile) ? fs.readFileSync(replyFile, 'utf8').replace(/\r\n/g, '\n') : '', files });
  }
  return out;
}

/** Every grader/sample problem, as messages; empty if none. */
function testGraders() {
  const errors = [];
  let checked = 0;
  for (const caseDir of findCases()) {
    const mutant = readMutant(caseDir);
    if (mutant) {
      const sampleFile = path.join(caseDir, 'sample.json');
      if (!fs.existsSync(sampleFile)) continue;
      const sample = JSON.parse(fs.readFileSync(sampleFile, 'utf8'));
      const graders = textGraders(path.join(EVALS_DIR, mutant.of));
      for (const name of mutant.caught_by) {
        if (!graders.has(name)) continue;
        checked += 1;
        if (passes(graders.get(name), sample)) errors.push(`${rel(caseDir)}: caught_by grader ${name} passes on the mutant's sample, so it can't catch it`);
      }
      for (const re of (mutant.played && mutant.played.reply_matches) || []) {
        if (!new RegExp(re, 'm').test(sample.reply)) errors.push(`${rel(caseDir)}: sample reply doesn't meet played.reply_matches /${re}/`);
      }
      continue;
    }
    const samples = goodSamples(caseDir);
    if (samples.size === 0) continue;
    const graders = textGraders(caseDir);
    for (const [sname, sample] of samples) {
      for (const [gname, grader] of graders) {
        checked += 1;
        if (!passes(grader, sample)) errors.push(`${rel(caseDir)}: grader ${gname} rejects the good sample "${sname}"`);
      }
    }
  }
  if (checked === 0) errors.push('no grader/sample checks ran: no samples found');
  return errors;
}

function main() {
  const errors = testGraders();
  for (const e of errors) console.error(`  ✗ ${e}`);
  console.log(errors.length ? `${errors.length} problem(s)` : 'eval graders OK');
  process.exit(errors.length ? 1 : 0);
}

if (require.main === module) main();

module.exports = { parseGrader, passes, testGraders };
