#!/usr/bin/env node
'use strict';

/**
 * Says what an eval run's numbers mean, so a headline like "35/35" isn't read as more than it is.
 * Reads the harness's eval-results.json and (if present) the selection written by
 * scripts/select-eval-set.js, and prints Markdown (also appended to $GITHUB_STEP_SUMMARY when set):
 *
 *   - scenarios × runs per scenario = agent runs, stated as such: repeats of one scenario measure
 *     consistency on that scenario, not breadth;
 *   - the set, each case's frozen version, and whether its graders or scenario were changed after
 *     seeing outputs (sets.json's `tuning`), with what that does to the result's meaning;
 *   - per case, runs passing every harness grader, and which graders failed how often.
 *
 * It doesn't decide pass/fail (the harness's threshold and the verifier do) and makes no model
 * calls. The verifier's checks are reported separately by scripts/verify-eval-runs.js.
 *
 * Usage: node scripts/summarize-eval-results.js eval-results.json [selection.json]
 */

const fs = require('fs');
const path = require('path');
const { EVALS_DIR, readMutant } = require('./build-eval-fixtures');
const { readSets, setOf, caseKey, HELD_OUT_SUITE } = require('./lib/eval-sets');

const PLUGIN_ROOT = path.dirname(EVALS_DIR);
const DEFAULT_SELECTION = path.join(EVALS_DIR, '.selected', 'selection.json');

/** The original case directory for a result's `dir` (a .selected copy maps back to its source). */
function sourceDir(resultDir, selection) {
  const name = path.basename(resultDir);
  const picked = selection && selection.cases.find((c) => c.name === name);
  return path.join(PLUGIN_ROOT, picked ? picked.from : resultDir);
}

const isTuned = (entry) => Boolean(entry && /^yes\b/i.test(entry.tuning || ''));

function summarize(results, selection) {
  const sets = readSets();
  const rows = [];
  let runsTotal = 0;
  let runsPassed = 0;
  const runCounts = new Set();
  for (const c of results.cases || []) {
    const dir = sourceDir(c.dir, selection);
    const mutant = fs.existsSync(dir) ? readMutant(dir) : null;
    const set = fs.existsSync(dir) ? setOf(dir, sets) : 'unknown';
    const key = mutant ? mutant.of : (fs.existsSync(dir) ? caseKey(dir) : c.dir);
    const entry = sets.cases[key];
    const runs = (c.arms && c.arms.with) || [];
    const passed = runs.filter((r) => r.passed && !r.error).length;
    const failedGraders = new Map();
    for (const r of runs) for (const g of r.graders || []) if (!g.passed) failedGraders.set(g.name, (failedGraders.get(g.name) || 0) + 1);
    runsTotal += runs.length;
    runsPassed += passed;
    runCounts.add(runs.length);
    rows.push({ name: c.name, set, version: entry && entry.version, tuned: isTuned(entry), mutant: Boolean(mutant), runs: runs.length, passed, failedGraders });
  }

  const n = rows.length;
  const perCase = runCounts.size === 1 ? [...runCounts][0] : null;
  const out = [];
  const plugin = ((results.suite && results.suite.plugins) || [])[0];
  out.push('## What this eval run covers', '');
  out.push(`- **${n} scenario${n === 1 ? '' : 's'} × ${perCase != null ? `${perCase} run${perCase === 1 ? '' : 's'} each` : 'varying runs'} = ${runsTotal} agent runs**; ${runsPassed}/${runsTotal} passed every harness grader. ` +
    'Runs of one scenario are repeats: they show how consistent the agent is on that scenario, not how it does on others. ' +
    `The breadth of this result is ${n} scenario${n === 1 ? '' : 's'}, not ${runsTotal}.`);
  if (selection) out.push(`- Selected: suite \`${selection.suite}\`, set **${selection.set}**, case \`${selection.glob}\`.`);
  if (plugin || results.claudeVersion) out.push(`- Plugin ${plugin ? `${plugin.name} ${plugin.version}` : '?'}, Claude Code ${results.claudeVersion || '?'}, model ${(results.suite && results.suite.modelOverride) || '?'}, threshold ${results.suite ? results.suite.threshold : '?'}.`);

  const bySet = (s) => rows.filter((r) => r.set === s && !r.mutant);
  const mutants = rows.filter((r) => r.mutant);
  const regression = bySet('regression');
  if (regression.length) {
    const versions = [...new Set(regression.map((r) => `v${r.version}`))].join(', ');
    const tuned = regression.filter((r) => r.tuned).length;
    out.push(`- **Regression** (${regression.length}): frozen cases, grading at ${versions} (evals/CHANGELOG.md). A failure is a regression unless the case's version changed since the result it's compared with.` +
      (tuned ? ` ${tuned} of them had graders or the scenario changed after seeing agent outputs (sets.json \`tuning\`): a pass there shows the behaviour still holds on a case shaped around earlier outputs, not that it generalises.` : ''));
  }
  if (bySet('development').length) out.push(`- **Development** (${bySet('development').length}): graders and prompts are still iterated against these; read results as debugging evidence, not as a measure of generalisation.`);
  if (bySet('held-out').length) out.push(`- **Held-out (generalisation)** (${bySet('held-out').length}): never used for tuning. With this few scenarios the result is weak evidence either way; report it on its own line, never folded into another total.`);
  if (mutants.length) out.push(`- **Mutants** (${mutants.length}): scripted faulty agents. A kill shows the listed graders catch that specific fault; it doesn't measure how reliably the graders separate good from bad across varied real outputs (see \`node scripts/grader-accuracy.js\`).`);
  if (rows.some((r) => r.set === 'unknown')) out.push('- Some cases couldn\'t be matched to a case directory, so their set is unknown.');

  out.push('', '| Case | Set | Runs passing every grader | Failed graders (runs) |', '|---|---|---|---|');
  for (const r of rows) {
    const set = `${r.mutant ? 'mutant of ' : ''}${r.set}${r.version ? ` v${r.version}` : ''}${r.tuned ? ', tuned' : ''}`;
    const failed = [...r.failedGraders].map(([g, k]) => `${g} (${k})`).join(', ') || '—';
    out.push(`| ${r.name} | ${set} | ${r.passed}/${r.runs} | ${failed} |`);
  }
  out.push('');
  return out.join('\n');
}

function main() {
  const [resultsFile, selectionFile] = process.argv.slice(2);
  if (!resultsFile) { console.error('usage: node scripts/summarize-eval-results.js eval-results.json [selection.json]'); process.exit(2); }
  const results = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
  const selPath = selectionFile || DEFAULT_SELECTION;
  const selection = fs.existsSync(selPath) ? JSON.parse(fs.readFileSync(selPath, 'utf8')) : null;
  const md = summarize(results, selection);
  process.stdout.write(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
}

if (require.main === module) main();

module.exports = { summarize, HELD_OUT_SUITE };
