'use strict';

// npm run test:coverage:merge [-- --json]
//
// Runs the unit layer (this project's only test layer) with V8 coverage and prints the summary
// STANDARDS.md's output contract asks for. Writes nothing to disk: CI runs it in a read-only
// checkout. With --json it prints the layer's coverage-final.json (Istanbul format) instead, for
// anyone checking the figures. Exits 1 on a validity failure (the tests failed, no coverage data,
// a zero total, or an in-scope file missing from the inventory).

const { EXCLUDE, inScopeFiles, runWithCoverage, measure, toIstanbul } = require('./lib/coverage');

const pct = (covered, total) => (total ? ((100 * covered) / total).toFixed(2) : '0.00');

function main() {
  const run = runWithCoverage();
  const failures = [];
  if (run.status !== 0) failures.push(`unit: the tests failed (exit ${run.status}):\n${run.output}`);
  if (!run.scripts) failures.push('unit: no coverage data came back from the test process');
  const files = measure(run.scripts);

  if (process.argv.includes('--json')) {
    process.stdout.write(`${JSON.stringify(toIstanbul(files), null, 2)}\n`);
    process.exit(failures.length ? 1 : 0);
  }

  const onDisk = inScopeFiles();
  const missing = onDisk.filter((f) => !(f in files));
  if (missing.length) failures.push(`inventory: in scope on disk but missing from the inventory: ${missing.join(', ')}`);

  const all = Object.values(files);
  const st = all.flatMap((f) => f.statements);
  const br = all.flatMap((f) => f.branches);
  const fn = all.flatMap((f) => f.functions);
  const stCovered = st.filter((s) => s.count > 0).length;
  const brCovered = br.filter((b) => b.count > 0).length;
  const fnCovered = fn.filter((f) => f.count > 0).length;
  if (!st.length) failures.push('unit: zero statements in the inventory');
  if (!br.length) failures.push('unit: zero branches in the inventory');

  console.log(`unit: statements ${pct(stCovered, st.length)}% (${stCovered}/${st.length}), branches ${pct(brCovered, br.length)}% (${brCovered}/${br.length}), functions ${pct(fnCovered, fn.length)}% (${fnCovered}/${fn.length})`);
  console.log(`Inventory: ${onDisk.length} source files in scope on disk (src/, excluding ${[...EXCLUDE].join(', ')}), ${Object.keys(files).length} in the inventory; secondary layers: none; unclassified items: 0`);
  const uncovered = [];
  for (const [file, f] of Object.entries(files)) {
    for (const s of f.statements) if (s.count === 0) uncovered.push(`${file}:${s.line} (statement)`);
    for (const b of f.branches) if (b.count === 0) uncovered.push(`${file}:${b.line} (branch)`);
  }
  console.log(`Uncovered: ${uncovered.length ? uncovered.join(', ') : 'none'}`);

  // Investigation signals (STANDARDS.md "Coverage measurement"): printed, never failing the run.
  if (st.length && stCovered === st.length) console.log('Coverage signal: unit — no zero-hit statements anywhere in the layer');
  for (const [file, f] of Object.entries(files)) {
    const counts = new Set(f.statements.map((s) => s.count));
    if (f.statements.length > 1 && counts.size === 1 && !counts.has(0)) console.log(`Coverage signal: unit — uniform hit counts in ${file} (every statement ${[...counts][0]})`);
    if (f.statements.some((s) => s.count > 0) && !f.functions.length && /\bfunction\b|=>/.test(f.source)) console.log(`Coverage signal: unit — no function data for ${file}`);
  }

  console.log(`Combined coverage: ${pct(stCovered, st.length)}% (${stCovered}/${st.length} statements)`);
  console.log(`Combined branch coverage: ${pct(brCovered, br.length)}% (${brCovered}/${br.length} branches)`);
  for (const f of failures) console.error(`Validity failure: ${f}`);
  process.exit(failures.length ? 1 : 0);
}

main();
