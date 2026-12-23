'use strict';

// Shared by coverage-merge.js and mutate.js: runs the tests once under coverage-hook.js and turns
// V8's block coverage into per-line statement counts and per-block branch counts for src/.
//
//   statement  a line of src/ holding code (not blank, not only a comment, not only closing
//              brackets); its count is that of the innermost V8 range containing its first
//              character
//   branch     a block range V8 reports inside a function (a then/else arm, a loop body, the
//              code after an early return, a short-circuit operand...); covered if its count > 0
//   function   a function V8 reports; covered if called at least once
//
// A file no test loads has every statement at 0. V8 reports no block ranges for a function that
// was never called, so that function's branches aren't in the branch total (its statements are,
// at 0, and it counts as an uncovered function).

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { fileURLToPath } = require('node:url');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');
// Shared exclusion list (.waypoint/stack.md, "coverage"): the process entry point, which reads
// the environment and listens; only a deployment starts it.
const EXCLUDE = new Set(['src/main.js']);

const rel = (file) => path.relative(ROOT, file).split(path.sep).join('/');

/** Every in-scope source file on disk, relative to the project root. */
function inScopeFiles(dir = SRC) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...inScopeFiles(full));
    else if (entry.name.endsWith('.js') && !EXCLUDE.has(rel(full))) out.push(rel(full));
  }
  return out.sort();
}

/** Runs every test in one process under the coverage hook. */
function runWithCoverage(extraHooks = [], env = process.env) {
  const args = ['--require', path.join(__dirname, 'coverage-hook.js')];
  for (const hook of extraHooks) args.push('--require', hook);
  args.push(path.join(__dirname, 'run-tests.js'));
  const run = spawnSync(process.execPath, args, {
    cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe', 'pipe'], timeout: 120000,
  });
  let scripts = null;
  try { scripts = JSON.parse(run.output[3] || 'null'); } catch { scripts = null; }
  return { status: run.status, output: `${run.stdout || ''}${run.stderr || ''}`, scripts };
}

/** The code lines of a source text: [{ line (1-based), offset of its first code character }]. */
function codeLines(source) {
  const out = [];
  let offset = 0;
  let inComment = false;
  source.split('\n').forEach((text, i) => {
    let rest = text;
    if (inComment) {
      const end = rest.indexOf('*/');
      if (end === -1) rest = '';
      else { inComment = false; rest = ' '.repeat(end + 2) + rest.slice(end + 2); }
    }
    const trimmed = rest.trim();
    if (trimmed.startsWith('/*')) {
      if (!trimmed.includes('*/')) inComment = true;
    } else if (trimmed && !trimmed.startsWith('//') && !/^[\]\)\};,]+$/.test(trimmed)) {
      out.push({ line: i + 1, offset: offset + rest.indexOf(trimmed[0]) });
    }
    offset += text.length + 1;
  });
  return out;
}

/** 1-based line of a character offset. */
function lineOf(source, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < source.length; i += 1) if (source[i] === '\n') line += 1;
  return line;
}

/** The count of the innermost range containing `offset`, or 0. */
function countAt(functions, offset) {
  let best = null;
  for (const fn of functions) {
    for (const r of fn.ranges) {
      if (r.startOffset <= offset && offset < r.endOffset && (!best || r.endOffset - r.startOffset < best.endOffset - best.startOffset)) best = r;
    }
  }
  return best ? best.count : 0;
}

/**
 * The unit layer's coverage of every in-scope file, from one test run's V8 scripts:
 * { [relPath]: { source, statements: [{ line, count }], branches: [{ line, count }], functions: [{ name, line, count }] } }
 */
function measure(scripts) {
  const byFile = new Map();
  for (const script of scripts || []) byFile.set(rel(fileURLToPath(script.url)), script);
  const files = {};
  for (const file of inScopeFiles()) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
    const script = byFile.get(file);
    const fns = script ? script.functions : [];
    const statements = codeLines(source).map(({ line, offset }) => ({ line, count: script ? countAt(fns, offset) : 0 }));
    const branches = [];
    const functions = [];
    for (const fn of fns) {
      const [body, ...blocks] = fn.ranges;
      const isModule = body.startOffset === 0 && body.endOffset >= source.length;
      if (!isModule) functions.push({ name: fn.functionName || '(anonymous)', line: lineOf(source, body.startOffset), count: body.count });
      for (const b of blocks) branches.push({ line: lineOf(source, b.startOffset), count: b.count });
    }
    files[file] = { source, statements, branches, functions };
  }
  return files;
}

/** The same data in Istanbul's coverage-final.json format, keyed by absolute path. */
function toIstanbul(files) {
  const out = {};
  for (const [file, { statements, branches, functions }] of Object.entries(files)) {
    const loc = (line) => ({ start: { line, column: 0 }, end: { line, column: 0 } });
    const entry = { path: path.join(ROOT, file), statementMap: {}, s: {}, fnMap: {}, f: {}, branchMap: {}, b: {} };
    statements.forEach((st, i) => { entry.statementMap[i] = loc(st.line); entry.s[i] = st.count; });
    functions.forEach((fn, i) => { entry.fnMap[i] = { name: fn.name, decl: loc(fn.line), loc: loc(fn.line), line: fn.line }; entry.f[i] = fn.count; });
    branches.forEach((br, i) => { entry.branchMap[i] = { loc: loc(br.line), type: 'block', locations: [loc(br.line)], line: br.line }; entry.b[i] = [br.count]; });
    out[entry.path] = entry;
  }
  return out;
}

module.exports = { ROOT, EXCLUDE, inScopeFiles, runWithCoverage, codeLines, measure, toIstanbul };
