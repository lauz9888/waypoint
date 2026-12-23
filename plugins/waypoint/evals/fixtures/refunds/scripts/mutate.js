'use strict';

// npm run test:mutation [-- [--base <ref>] [<file>...]]
//
// Mutation testing of the lines changed since <ref> (default: main), in the given src/ files (by
// default every in-scope src/ file with changed lines). For each mutant it re-runs every test in a
// process whose module loader hands the tests the mutated source; nothing is written to disk. A
// mutant is KILLED when a test fails (or the run times out), SURVIVED when every test still
// passes, and NO COVERAGE when no test runs its line (it isn't run). The operators follow
// StrykerJS's: equality and boundary, arithmetic, logical, Math methods, conditions forced
// true/false, boolean and string literals.
//
// Score: killed / (killed + survived + no coverage), timeouts counted as killed.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT, inScopeFiles, runWithCoverage, measure } = require('./lib/coverage');

const TIMEOUT_MS = 60000;

function git(args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr.trim()}`);
  return r.stdout;
}

/** Lines of `file` added or changed since the merge base with `base` (working tree included). */
function changedLines(file, base) {
  const mergeBase = git(['merge-base', base, 'HEAD']).trim();
  const lines = new Set();
  for (const m of git(['diff', '-U0', '--no-color', mergeBase, '--', file]).matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(m[1]);
    const count = m[2] === undefined ? 1 : Number(m[2]);
    for (let i = 0; i < count; i += 1) lines.add(start + i);
  }
  return lines;
}

/**
 * The line with string, template and comment contents blanked (same length), and the literals
 * found: [{ start, end, quote }]. Good enough for this codebase's style: no multi-line literals.
 */
function mask(text) {
  let out = '';
  const literals = [];
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/') { out += ' '.repeat(text.length - i); break; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1;
      literals.push({ start: i, end: j + 1, quote: c });
      out += c + ' '.repeat(Math.max(0, j - i - 1)) + (j < text.length ? c : '');
      i = j;
      continue;
    }
    if (c === '/' && /[=(,:]\s*$/.test(out)) { // a regex literal
      let j = i + 1;
      while (j < text.length && text[j] !== '/') j += text[j] === '\\' ? 2 : 1;
      out += '/' + ' '.repeat(Math.max(0, j - i - 1)) + (j < text.length ? '/' : '');
      i = j;
      continue;
    }
    out += c;
  }
  return { masked: out, literals };
}

/** The index of the bracket closing the one at `open`, in a masked line, or -1. */
function closing(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i += 1) {
    if ('([{'.includes(masked[i])) depth += 1;
    else if (')]}'.includes(masked[i])) { depth -= 1; if (depth === 0) return i; }
  }
  return -1;
}

const EQUALITY = { '<': ['<=', '>='], '<=': ['<', '>'], '>': ['>=', '<='], '>=': ['>', '<'], '===': ['!=='], '!==': ['==='] };
const ARITHMETIC = { '+': '-', '-': '+', '*': '/', '/': '*' };
const LOGICAL = { '&&': '||', '||': '&&', '??': '&&' };
const METHODS = { 'Math.floor': ['Math.ceil', 'Math.round'], 'Math.ceil': ['Math.floor'], 'Math.round': ['Math.floor'], 'Math.min': ['Math.max'], 'Math.max': ['Math.min'] };

/** Every mutant of one line: [{ column (1-based), operator, from, to, text (the mutated line) }]. */
function mutantsOfLine(text) {
  const { masked, literals } = mask(text);
  if (!masked.trim() || /^\s*('use strict'|"use strict");/.test(text)) return [];
  const out = [];
  const add = (start, end, operator, to) => out.push({ column: start + 1, operator, from: text.slice(start, end), to, text: text.slice(0, start) + to + text.slice(end) });
  for (const m of masked.matchAll(/===|!==|<=|>=|(?<![=<>!\-])[<>](?![=<>])/g)) {
    for (const to of EQUALITY[m[0]]) add(m.index, m.index + m[0].length, 'EqualityOperator', to);
  }
  for (const m of masked.matchAll(/(?<=\S )([+\-*/])(?= \S)/g)) add(m.index, m.index + 1, 'ArithmeticOperator', ARITHMETIC[m[1]]);
  for (const m of masked.matchAll(/&&|\|\||\?\?/g)) add(m.index, m.index + 2, 'LogicalOperator', LOGICAL[m[0]]);
  for (const m of masked.matchAll(/Math\.(floor|ceil|round|min|max)\b/g)) {
    for (const to of METHODS[m[0]]) add(m.index, m.index + m[0].length, 'MethodExpression', to);
  }
  for (const m of masked.matchAll(/\b(if|while) \(/g)) {
    const open = m.index + m[0].length - 1;
    const close = closing(masked, open);
    if (close > open + 1) for (const to of ['true', 'false']) add(open + 1, close, 'ConditionalExpression', to);
  }
  const ternary = /(?:=|return) (?!.*=>)(.+?) \? /.exec(masked);
  if (ternary) {
    const start = ternary.index + ternary[0].indexOf(ternary[1]);
    for (const to of ['true', 'false']) add(start, start + ternary[1].length, 'ConditionalExpression', to);
  }
  for (const m of masked.matchAll(/\b(true|false)\b/g)) add(m.index, m.index + m[0].length, 'BooleanLiteral', m[0] === 'true' ? 'false' : 'true');
  for (const lit of literals) {
    if (lit.end - lit.start <= 2) continue;
    if (/require\(\s*$/.test(masked.slice(0, lit.start))) continue;
    add(lit.start, lit.end, 'StringLiteral', lit.quote + lit.quote);
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  let base = 'main';
  const files = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--base') base = args[++i];
    else files.push(args[i].split(path.sep).join('/'));
  }
  const inScope = new Set(inScopeFiles());
  const targets = (files.length ? files : [...inScope]).filter((f) => {
    if (!inScope.has(f)) { console.log(`skipped ${f}: not an in-scope src/ file`); return false; }
    return true;
  });

  const baseline = runWithCoverage();
  if (baseline.status !== 0) {
    console.error(`The tests fail without any mutant, so nothing can be measured:\n${baseline.output}`);
    process.exit(1);
  }
  const coverage = measure(baseline.scripts);

  const results = [];
  for (const file of targets) {
    const changed = changedLines(file, base);
    if (!changed.size) continue;
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
    const lines = source.split('\n');
    const hits = new Map(coverage[file].statements.map((s) => [s.line, s.count]));
    for (const line of [...changed].sort((a, b) => a - b)) {
      if (!hits.has(line)) continue; // not a statement line
      for (const m of mutantsOfLine(lines[line - 1] || '')) {
        const where = `${file}:${line}:${m.column}`;
        let status;
        if (!hits.get(line)) status = 'NO COVERAGE';
        else {
          const mutated = [...lines.slice(0, line - 1), m.text, ...lines.slice(line)].join('\n');
          const run = spawnSync(process.execPath, ['--require', path.join(__dirname, 'lib', 'mutant-hook.js'), path.join(__dirname, 'lib', 'run-tests.js')], {
            cwd: ROOT, encoding: 'utf8', stdio: 'ignore', timeout: TIMEOUT_MS,
            env: { ...process.env, MUTANT_FILE: path.join(ROOT, file), MUTANT_SOURCE: mutated },
          });
          status = run.error && run.error.code === 'ETIMEDOUT' ? 'TIMEOUT' : run.status === 0 ? 'SURVIVED' : 'KILLED';
        }
        results.push({ where, ...m, status, original: lines[line - 1].trim() });
        console.log(`${status.padEnd(11)} ${where}  ${m.operator}: ${m.from} → ${m.to || '(empty)'}`);
      }
    }
  }

  const count = (s) => results.filter((r) => r.status === s).length;
  const killed = count('KILLED') + count('TIMEOUT');
  const denominator = killed + count('SURVIVED') + count('NO COVERAGE');
  console.log('');
  for (const r of results.filter((x) => x.status === 'SURVIVED' || x.status === 'NO COVERAGE')) {
    console.log(`${r.status}: ${r.where}  ${r.operator}: ${r.from} → ${r.to}\n    ${r.original}\n    ${r.text.trim()}`);
  }
  console.log(denominator
    ? `Mutation score: ${((100 * killed) / denominator).toFixed(2)}% (killed ${count('KILLED')}, timeout ${count('TIMEOUT')}, survived ${count('SURVIVED')}, no coverage ${count('NO COVERAGE')}) on lines changed since ${base}`
    : `Mutation score: n/a (no mutable lines changed since ${base})`);
}

main();
