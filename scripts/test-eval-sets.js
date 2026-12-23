#!/usr/bin/env node
'use strict';

/**
 * Tests the eval sets machinery without a model: the frozen-case check on the real tree
 * (scripts/lib/eval-sets.js), what makes a frozen case's hash change and what doesn't, the case
 * selection rules (scripts/select-eval-set.js), and that the run summary states scenarios × runs
 * (scripts/summarize-eval-results.js).
 *
 * Usage: node scripts/test-eval-sets.js        (exit 1 on any failure)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { EVALS_DIR } = require('./build-eval-fixtures');
const PLUGIN_ROOT_DIR = path.dirname(EVALS_DIR);
const { checkSets, contentHash, readSets } = require('./lib/eval-sets');
const { select, globToRegExp } = require('./select-eval-set');
const { summarize } = require('./summarize-eval-results');

function testSets() {
  const errors = [];
  const expect = (cond, msg) => { if (!cond) errors.push(msg); };

  // The real tree: every frozen case matches its hash and has a change-log line.
  errors.push(...checkSets());

  // What changes a frozen hash: graders do; samples/, labels/, results/ and line endings don't.
  const src = path.join(EVALS_DIR, 'tier-j', 'ev-08-stacking-specified');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-sets-'));
  try {
    const copy = path.join(tmp, 'case');
    fs.cpSync(src, copy, { recursive: true });
    const base = contentHash(copy);
    expect(base === contentHash(src), 'contentHash differs between a case and its copy');
    for (const d of ['samples', 'labels', 'results']) {
      fs.mkdirSync(path.join(copy, d, 'x'), { recursive: true });
      fs.writeFileSync(path.join(copy, d, 'x', 'new.md'), 'anything');
    }
    expect(contentHash(copy) === base, 'adding to samples/, labels/ or results/ changed the frozen hash');
    const grader = path.join(copy, 'graders', 'status-ready.md');
    const text = fs.readFileSync(grader, 'utf8').replace(/\r\n/g, '\n');
    fs.writeFileSync(grader, text.replace(/\n/g, '\r\n'));
    expect(contentHash(copy) === base, 'CRLF line endings changed the frozen hash');
    fs.writeFileSync(grader, text.replace('ready', 'ready\\b'));
    expect(contentHash(copy) !== base, 'editing a grader did not change the frozen hash');
    fs.writeFileSync(grader, text);
    fs.writeFileSync(path.join(copy, 'graders', 'new-grader.md'), '---\ntype: regex\npattern: x\n---\n');
    expect(contentHash(copy) !== base, 'adding a grader did not change the frozen hash');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  // Selection rules.
  const sets = readSets();
  const regressionJ = Object.entries(sets.cases).filter(([k, v]) => k.startsWith('tier-j/') && v.set === 'regression').length;
  const r = select('evals/tier-j', 'regression');
  expect(!r.error && r.cases.length === regressionJ, `select tier-j regression: expected ${regressionJ} cases, got ${r.error || r.cases.length}`);
  expect(!r.error && r.cases.every((c) => c.version >= 1), 'selected regression cases carry their version');
  expect(/only with suite evals\/held-out/.test(select('evals/tier-s', 'held-out').error || ''), 'set held-out outside evals/held-out was not refused');
  expect(/only with set held-out/.test(select('evals/held-out', 'tuned').error || ''), 'suite evals/held-out with set tuned was not refused');
  expect(/no case/.test(select('evals/tier-s', 'regression', 'm19').error || ''), 'a glob matching nothing was not refused');
  expect(/set must be/.test(select('evals/tier-s', 'everything').error || ''), 'an unknown set was not refused');
  expect(/no suite/.test(select('evals/selected').error || ''), 'the selection output dir was accepted as a suite');
  // `claude plugin eval --eval-dir` takes only plain names: a letter or digit first, then letters,
  // digits, . _ - @ + (run 51459132265 failed before any agent ran on "evals/.selected/held-out").
  // The held-out set may be empty between cases (a selection error then), so it's checked when it has some.
  const h = select('evals/held-out', 'held-out');
  for (const sel of h.error && /no case/.test(h.error) ? [r] : [r, h]) {
    expect(!sel.error && sel.evalDir.split('/').every((seg) => /^[A-Za-z0-9][A-Za-z0-9._@+-]*$/.test(seg)),
      `selection --eval-dir "${sel.error || sel.evalDir}" isn't plain directory names, which the harness refuses`);
    // A copy must sit at its source's depth, so a case's relative paths (prompt.md's plugins) still
    // reach the plugin (run 51460704377 copied a level deeper: no run could load it).
    for (const c of sel.error ? [] : sel.cases) {
      const fm = /^plugins:\s*\[(.*)\]\s*$/m.exec(fs.readFileSync(path.join(PLUGIN_ROOT_DIR, c.from, 'prompt.md'), 'utf8'));
      for (const p of fm ? JSON.parse(`[${fm[1]}]`) : []) {
        const fromCopy = path.resolve(PLUGIN_ROOT_DIR, sel.evalDir, c.name, p);
        expect(fromCopy === path.resolve(PLUGIN_ROOT_DIR, c.from, p) && fromCopy === PLUGIN_ROOT_DIR,
          `${c.from}: plugins "${p}" resolves to ${path.relative(PLUGIN_ROOT_DIR, fromCopy) || '.'} from its copy in ${sel.evalDir}, not the plugin`);
      }
    }
  }
  const m = select('evals/mutants', 'regression', 'm2[1-3]-*');
  expect(!m.error && m.cases.map((c) => c.name.slice(0, 3)).join() === 'm21,m22,m23', `bracket glob over mutants: got ${m.error || m.cases.map((c) => c.name).join()}`);
  expect(globToRegExp('ev-0?-*').test('ev-08-amend-keeps-ids') && !globToRegExp('m19').test('m19-requirements-edit-hook'), 'globToRegExp matches whole names like the shell');

  // The summary says what a total covers.
  const fake = (name, dir, runs) => ({ name, dir, arms: { with: Array.from({ length: runs }, () => ({ passed: true, error: null, graders: [] })) } });
  const md = summarize({ suite: { threshold: 0.8 }, cases: [
    fake('ev-08-stacking-conflict', 'evals/tier-j/ev-08-stacking-conflict', 5),
    fake('ev-08-backend-no-ui', 'evals/tier-j/ev-08-backend-no-ui', 5),
  ] }, null);
  expect(/2 scenarios × 5 runs each = 10 agent runs/.test(md), 'summary does not state scenarios × runs');
  expect(/not 10/.test(md), 'summary does not say the breadth is the scenario count');
  expect(/Regression/.test(md) && /tuned/.test(md), 'summary does not name the set and the tuned cases');
  return errors;
}

function main() {
  const errors = testSets();
  for (const e of errors) console.error(`  ✗ ${e}`);
  console.log(errors.length ? `${errors.length} problem(s)` : 'eval sets OK');
  process.exit(errors.length ? 1 : 0);
}

if (require.main === module) main();

module.exports = { testSets };
