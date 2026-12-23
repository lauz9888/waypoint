#!/usr/bin/env node
'use strict';

/**
 * Picks the eval cases a run covers, by suite, set and case glob, and copies them into a suite dir
 * of their own for `claude plugin eval --eval-dir`, since the harness takes one directory and one
 * glob and the sets (evals/sets.json) cut across suites. Writes no model calls; copies only.
 *
 *   set "tuned" (the default): development + regression, i.e. every case in the suite except
 *     held-out ones: what the workflow ran before sets existed.
 *   set "development" / "regression": only that set's cases in the suite. A mutant counts as the
 *     set of the case it copies.
 *   set "held-out": only with suite evals/held-out, and evals/held-out only with this set, so a
 *     held-out case is never part of an ordinary run.
 *
 * The copy goes to plugins/waypoint/evals/selected/<case>/ (gitignored, and not a suite
 * build-eval-fixtures.js scans), replacing any earlier copy; each case keeps everything but its
 * results/. One suite per selection, so the cases sit straight under selected/, at the same depth
 * as their source: the relative paths inside a case (prompt.md's `plugins: ["../../.."]`, a
 * fixture.json's `verify.hidden` or `overlayFrom`) still resolve from the copy. Run 51460704377
 * copied them a level deeper and no run could load the plugin. Also writes evals/selection.json ({ suite, set, glob, evalDir, cases: [{ name,
 * from, set, version }] }) for scripts/summarize-eval-results.js. With $GITHUB_OUTPUT set, appends
 * `eval_dir=<dir under plugins/waypoint/>` and `count=<n>`.
 *
 * Usage: node scripts/select-eval-set.js <suite dir under plugins/waypoint/, e.g. evals/tier-s> [set] [case glob]
 * Exits 1, naming what's available, when the selection is empty or the suite/set pair isn't allowed.
 */

const fs = require('fs');
const path = require('path');
const { EVALS_DIR } = require('./build-eval-fixtures');
const { HELD_OUT_SUITE, readSets, setOf, caseKey } = require('./lib/eval-sets');

const PLUGIN_ROOT = path.dirname(EVALS_DIR);
const SELECTED_DIR = path.join(EVALS_DIR, 'selected');
const SELECTION_FILE = path.join(EVALS_DIR, 'selection.json');
// Directories under evals/ that hold no cases of their own (selected/ is this script's output).
const NOT_A_SUITE = new Set(['fixtures', 'baselines', 'results', 'selected']);
const SELECTABLE = ['tuned', 'development', 'regression', 'held-out'];

/** A shell-style glob (*, ?, [...]) over a whole case name, as `case "$n" in $glob)` matches. */
function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') re += '.*';
    else if (c === '?') re += '.';
    else if (c === '[') {
      const end = glob.indexOf(']', i + 1);
      if (end === -1) re += '\\[';
      else { re += `[${glob.slice(i + 1, end).replace(/^!/, '^').replace(/\\/g, '\\\\')}]`; i = end; }
    } else re += c.replace(/[.+^${}()|\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

function copyCase(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name === 'results') continue;
    fs.cpSync(path.join(from, e.name), path.join(to, e.name), { recursive: true });
  }
}

/** The selection, or { error }. Doesn't touch the filesystem. */
function select(suite, set = 'tuned', glob = '*') {
  if (!SELECTABLE.includes(set)) return { error: `set must be one of ${SELECTABLE.join(', ')}, not "${set}"` };
  const suiteName = suite.replace(/^evals\//, '').replace(/\/$/, '');
  const suiteDir = path.join(EVALS_DIR, suiteName);
  if (!suite.startsWith('evals/') || !fs.existsSync(suiteDir) || suiteName.startsWith('.') || NOT_A_SUITE.has(suiteName)) {
    return { error: `no suite at plugins/waypoint/${suite}` };
  }
  if ((set === 'held-out') !== (suiteName === HELD_OUT_SUITE)) {
    return { error: set === 'held-out'
      ? `set held-out runs only with suite evals/${HELD_OUT_SUITE}`
      : `suite evals/${HELD_OUT_SUITE} runs only with set held-out, so held-out cases are never part of an ordinary run` };
  }
  const sets = readSets();
  const match = globToRegExp(glob);
  const all = fs.readdirSync(suiteDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(suiteDir, e.name, 'prompt.md')))
    .map((e) => e.name).sort();
  const cases = [];
  for (const name of all) {
    const dir = path.join(suiteDir, name);
    const caseSet = setOf(dir, sets);
    const inSet = set === 'tuned' ? caseSet !== 'held-out' : caseSet === set;
    if (!inSet || !match.test(name)) continue;
    const entry = sets.cases[caseKey(dir)] || {};
    cases.push({ name, from: `evals/${suiteName}/${name}`, set: caseSet, ...(entry.version ? { version: entry.version } : {}) });
  }
  if (cases.length === 0) {
    const sets2 = all.map((n) => `${n} (${setOf(path.join(suiteDir, n), sets)})`);
    return { error: `no case in evals/${suiteName} is in set "${set}" and matches "${glob}". Cases: ${sets2.join(', ') || 'none'}` };
  }
  return { suite: `evals/${suiteName}`, set, glob, evalDir: 'evals/selected', cases };
}

function main() {
  const [suite, set = 'tuned', glob = '*'] = process.argv.slice(2);
  if (!suite) { console.error('usage: node scripts/select-eval-set.js <evals/suite> [set] [case glob]'); process.exit(2); }
  const s = select(suite, set, glob);
  if (s.error) {
    console.error(process.env.GITHUB_ACTIONS ? `::error::${s.error}` : s.error);
    process.exit(1);
  }
  fs.rmSync(SELECTED_DIR, { recursive: true, force: true });
  fs.rmSync(SELECTION_FILE, { force: true });
  for (const c of s.cases) copyCase(path.join(PLUGIN_ROOT, c.from), path.join(PLUGIN_ROOT, s.evalDir, c.name));
  fs.writeFileSync(SELECTION_FILE, `${JSON.stringify(s, null, 2)}\n`);
  console.log(`${s.suite}, set ${s.set}, case "${s.glob}": ${s.cases.length} case(s) -> plugins/waypoint/${s.evalDir}`);
  for (const c of s.cases) console.log(`  ${c.name}  [${c.set}${c.version ? ` v${c.version}` : ''}]`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `eval_dir=${s.evalDir}\ncount=${s.cases.length}\n`);
}

if (require.main === module) main();

module.exports = { select, globToRegExp, SELECTED_DIR, SELECTION_FILE };
