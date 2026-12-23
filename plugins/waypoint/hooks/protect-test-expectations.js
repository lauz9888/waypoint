#!/usr/bin/env node
'use strict';

/**
 * Enforces STANDARDS.md's "Protecting test expectations" for the agents that may change a test
 * only with a declared justification — bug-fixer, implementer and qa-reviewer — instead of
 * relying on them to follow the prose. One script, three hook events:
 *
 * PreToolUse, for a tool call one of those agents makes (the hook input's `agent_type`), denies:
 *   - Edit, MultiEdit, NotebookEdit, or Write over an existing file, on a test file that isn't
 *     declared in the active run's `.workflow/<slug>/test-changes.md` with a line naming that file
 *     and either a REQ-NNN that run's requirements.md really contains, or `mechanical`, plus a
 *     reason;
 *   - any change to the run records a declaration is checked against: everything under
 *     `.workflow/` except an existing run's `test-changes.md` (so not requirements.md, design.md,
 *     or state.md, which holds `requirements-approved-hash`, and not a new run directory), and
 *     `.waypoint/config.json`, whose `testFiles` says which files are tests;
 *   - a Bash command that looks file-changing and names a test file, a directory holding one, or
 *     one of those records (the hook can't see what such a command would change, so test files
 *     are changed with Edit/Write, where it can).
 * Creating a new test file is allowed: adding a test doesn't weaken one. Test authors, the main
 * thread and every other agent are untouched.
 *
 * SubagentStart and SubagentStop are the backstop for what PreToolUse can't see (a script the
 * agent wrote and ran, a command pattern it doesn't know): at start the hook records the content
 * hash of every test file and run record in `.workflow/.baselines/<agent_id>.json` (itself a
 * protected record); at stop it compares, and if an existing test file changed without a valid
 * declaration, or a run record changed at all, it keeps the agent running once with the list, to
 * restore or declare them. The orchestrator's own diff check (SKILL.md, gate G3) still follows.
 *
 * The active run is the one whose state.md records the branch that's checked out (`branch:`,
 * from Step 4). A declaration counts only there, and only while that run is open (state.md's
 * status isn't `complete` or `delivered-pending-actions`), its requirements were approved
 * (state.md records `requirements-approved-hash`), and requirements.md still has that hash: a
 * REQ-NNN added after approval, or cited from another run, cites nothing.
 *
 * Paths are resolved through symbolic links, and test patterns match case-insensitively, so an
 * alias of a test file is still a test file.
 *
 * A declaration makes a change visible, not acceptable: the orchestrator still has every test
 * change independently reviewed (SKILL.md, "Protecting test expectations"), and now has a record
 * written before the edit to check the agent's TEST_CHANGES report against.
 *
 * Test files: `.waypoint/config.json`'s optional `testFiles` globs, else DEFAULT_TEST_FILES.
 * Exit 0 always; a denial is JSON on stdout.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const GUARDED = new Set(['bug-fixer', 'implementer', 'qa-reviewer']);
const DEFAULT_TEST_FILES = [
  '**/*.test.*', '**/*.spec.*', '**/__tests__/**', 'tests/**', 'test/**', 'e2e/**',
  '**/*.feature', '**/*.stories.*',
];
// Not visual baselines or snapshot files: implementer updates the baselines its design names at
// Step 8 without a declaration, and they change through the test runner's update command, which
// this hook can't see. The orchestrator's diff check and review cover them.
const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
// Bash that may change files. Restoring committed content (`git checkout -- <file>`, or from HEAD)
// is allowed: it can only put an expectation back. Checking out from any other ref isn't.
const CHANGING = new RegExp([
  String.raw`\bsed\s+(-\w*i|--in-place)`, String.raw`\bperl\b`, String.raw`\bruby\b`, String.raw`\b[gm]?awk\b.*\s-i\s*inplace`,
  String.raw`\b(tee|mv|cp|rm|rmdir|ln|truncate|patch|dd|install|rsync|unlink)\b`,
  String.raw`\bnode\s+(-e|--eval|-p|--print)\b`, String.raw`\bpython3?\b`,
  String.raw`\bgit\s+(apply|am|stash|cherry-pick|revert|merge|rebase|mv|rm|clean)\b`,
  String.raw`\bgit\s+checkout\s+(?!--\s|HEAD\s+--\s)\S`, String.raw`\bgit\s+restore\b.*--source(?![= ]HEAD\b)`,
  String.raw`\bfind\b.*\s-(delete|exec|execdir)\b`, String.raw`\s--(write|fix)\b`,
  String.raw`(^|[^0-9&>])>{1,2}\s*(?!&)\S`,
].join('|'));
// Commands that act on a whole directory: for these a bare directory name (`rm -rf tests`) counts.
const DIRECTORY_VERBS = /\b(rm|rmdir|mv|cp|ln|rsync|find|git\s+(rm|mv|clean|checkout|restore))\b/;
// Directories never walked for test files: too big, and not the project's own tests.
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const WALK_LIMIT = 50000;
const BASELINES = '.workflow/.baselines';

/** A glob (`**`, `*`, `?`) as an anchored, case-insensitive regex over a /-separated relative path. */
function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}

function testPatterns(projectDir) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(projectDir, '.waypoint', 'config.json'), 'utf8'));
    if (Array.isArray(config.testFiles) && config.testFiles.length && config.testFiles.every((g) => typeof g === 'string')) {
      return config.testFiles.map(globToRegex);
    }
  } catch { /* no or unreadable config: the defaults */ }
  return DEFAULT_TEST_FILES.map(globToRegex);
}

const posix = (p) => p.replace(/\\/g, '/');

/** The real path: symbolic links resolved, as far as the path exists, then the rest appended. */
function realish(abs) {
  let head = abs;
  const rest = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(head), ...rest); } catch { /* doesn't exist (yet) */ }
    const parent = path.dirname(head);
    if (parent === head) return abs;
    rest.unshift(path.basename(head));
    head = parent;
  }
}

/** The path relative to the project, /-separated ('' for the project itself), or null if outside it. */
function relative(projectDir, p) {
  const root = realish(path.resolve(projectDir));
  const rel = posix(path.relative(root, realish(path.resolve(projectDir, p))));
  if (rel === '') return '';
  return !rel.startsWith('../') && rel !== '..' && !path.isAbsolute(rel) ? rel : null;
}

/** The run directories under .workflow/ (each a slug; not .baselines). */
function runDirs(projectDir) {
  const root = path.join(projectDir, '.workflow');
  let names = [];
  try { names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name); } catch { return []; }
  return names.map((n) => path.join(root, n));
}

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };

/**
 * A protected run record or config file, for a project-relative path: anything under .workflow/
 * except `test-changes.md` in a run directory that already has a requirements.md, and
 * .waypoint/config.json. Case-insensitive, for case-insensitive file systems.
 */
function protectedRecord(projectDir, rel) {
  if (rel == null || rel === '') return false;
  const lower = rel.toLowerCase();
  if (lower === '.waypoint/config.json') return true;
  if (lower !== '.workflow' && !lower.startsWith('.workflow/')) return false;
  const m = rel.match(/^\.workflow\/([^/.][^/]*)\/test-changes\.md$/i);
  return !(m && fs.existsSync(path.join(projectDir, '.workflow', m[1], 'requirements.md')));
}

/** `git hash-object` of a file, plus the raw blob hash, since autocrlf can make them differ. */
function blobHashes(projectDir, file) {
  const hashes = new Set();
  const buf = fs.readFileSync(file);
  hashes.add(crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex'));
  const git = spawnSync('git', ['hash-object', '--', file], { cwd: projectDir, encoding: 'utf8' });
  if (git.status === 0 && git.stdout.trim()) hashes.add(git.stdout.trim().toLowerCase());
  return hashes;
}

/** The checked-out branch, or null (not a git repo, or a detached HEAD). */
function currentBranch(projectDir) {
  // symbolic-ref, not rev-parse: it also names a branch with no commits yet, and fails when detached.
  const git = spawnSync('git', ['symbolic-ref', '--quiet', '--short', 'HEAD'], { cwd: projectDir, encoding: 'utf8' });
  return (git.status === 0 && git.stdout.trim()) || null;
}

/** The `branch:` a run's state.md records (Step 4), or null. Not `branch-coverage-percent`. */
const recordedBranch = (state) => {
  const m = state.match(/^[\s*`-]*branch`?\s*:\s*`?([^\s`]+)`?\s*$/im);
  return m ? m[1] : null;
};

/**
 * Why a run's declarations can't count (a string), or null if they can: it has no requirements.md,
 * is finished, its requirements were never approved or changed since, or it isn't the run for the
 * branch that's checked out.
 */
function runProblem(projectDir, dir, branch) {
  const reqsFile = path.join(dir, 'requirements.md');
  if (!fs.existsSync(reqsFile)) return 'has no requirements.md';
  const state = read(path.join(dir, 'state.md')) || '';
  if (/^\W*status\W+(complete|delivered-pending-actions)\b/im.test(state)) return 'is finished';
  const approved = state.match(/requirements-approved-hash\W+([0-9a-f]{40,64})\b/i);
  if (!approved) return 'has no requirements-approved-hash in state.md (its requirements were never approved)';
  if (!blobHashes(projectDir, reqsFile).has(approved[1].toLowerCase())) {
    return 'has a requirements.md that changed since it was approved (it no longer matches requirements-approved-hash in state.md)';
  }
  const runBranch = recordedBranch(state);
  if (!runBranch) return 'records no branch in state.md, so it can\'t be matched to the checked-out branch';
  if (runBranch !== branch) return `is the run for branch ${runBranch}, not the checked-out ${branch || 'HEAD (no branch)'}`;
  return null;
}

const DECLARATION = /^\s*[-*]\s*`?([^`\s]+)`?\s+(?:—|–|-{1,2})\s+(REQ-\d{3}|mechanical)\s+(?:—|–|-{1,2})\s+(\S.{9,})$/i;

/**
 * Whether `rel` is declared in the active run's test-changes.md with a valid citation and a
 * reason. `problems` collects why a run that declares `rel` was passed over, for the message.
 */
function declared(projectDir, rel, problems = [], branch = currentBranch(projectDir)) {
  const same = (m) => m && posix(m[1]).replace(/^\.\//, '').toLowerCase() === rel.toLowerCase();
  for (const dir of runDirs(projectDir)) {
    const text = read(path.join(dir, 'test-changes.md'));
    if (text == null) continue;
    const lines = text.split(/\r?\n/);
    if (!lines.some((line) => same(line.match(DECLARATION)))) continue;
    const problem = runProblem(projectDir, dir, branch);
    if (problem) { problems.push(`.workflow/${path.basename(dir)} ${problem}`); continue; }
    const reqs = read(path.join(dir, 'requirements.md'));
    for (const line of lines) {
      const m = line.match(DECLARATION);
      if (!same(m)) continue;
      if (/^mechanical$/i.test(m[2])) return true;
      if (reqs && new RegExp(`\\b${m[2].toUpperCase()}\\b`).test(reqs)) return true;
    }
  }
  return false;
}

/** The active run's slug for a message: the run for the checked-out branch, else the only run. */
function slugHint(projectDir) {
  const dirs = runDirs(projectDir).filter((d) => fs.existsSync(path.join(d, 'requirements.md')));
  const branch = currentBranch(projectDir);
  const active = dirs.filter((d) => branch && recordedBranch(read(path.join(d, 'state.md')) || '') === branch);
  if (active.length === 1) return path.basename(active[0]);
  return dirs.length === 1 ? path.basename(dirs[0]) : '<slug>';
}

/**
 * Every file under `relDir` (project-relative, '' for the project), skipping SKIP_DIRS and
 * symbolic links. Stops early when `stop(rel)` is true; returns null past WALK_LIMIT entries.
 */
function walk(projectDir, relDir, stop = () => false) {
  const out = [];
  let seen = 0;
  const queue = [relDir];
  while (queue.length) {
    const d = queue.shift();
    let entries;
    try { entries = fs.readdirSync(path.join(projectDir, d), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (++seen > WALK_LIMIT) return null;
      const rel = d ? `${d}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) queue.push(rel); } else if (e.isFile()) {
        out.push(rel);
        if (stop(rel)) return out;
      }
    }
  }
  return out;
}

/** Whether a directory (project-relative) holds a test file. Too big to check counts as yes. */
function holdsTest(projectDir, relDir, isTest) {
  const files = walk(projectDir, relDir, isTest);
  return files == null || files.some(isTest);
}

/** Whether `rel` is the project, or a directory that holds a run record or the config. */
const holdsRecord = (rel) => rel === '' || ['.waypoint', '.workflow'].includes(rel.toLowerCase());

function isDirectory(projectDir, rel) {
  try { return fs.statSync(path.join(projectDir, rel)).isDirectory(); } catch { return false; }
}

function hookOutput(event, fields) {
  process.stdout.write(JSON.stringify(event === 'SubagentStop' ? fields
    : { hookSpecificOutput: { hookEventName: event, ...fields } }));
  process.exit(0);
}

/** The guarded agent's name for this input, or null for every other agent and the main thread. */
function guardedName(input) {
  const agent = String(input.agent_type || '');
  const [plugin, name] = agent.includes(':') ? agent.split(':') : ['waypoint', agent];
  return plugin === 'waypoint' && GUARDED.has(name) ? name : null;
}

const projectOf = (input, env) => env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

function decide(input, env = process.env) {
  const name = guardedName(input);
  if (!name) return null;
  const projectDir = projectOf(input, env);
  const patterns = testPatterns(projectDir);
  const isTest = (rel) => rel != null && rel !== '' && patterns.some((re) => re.test(rel));
  const ti = input.tool_input || {};

  const recordDenial = (what) => `Waypoint: ${what}, and ${name} may not change it: the approved requirements, the ` +
    "run's state (which records the approval's hash) and the project's test-file settings are what a test change is " +
    'checked against (STANDARDS.md, "Protecting test expectations"). If the requirements are wrong or don\'t settle ' +
    'the question, end with STATUS: needs-clarification; only the user re-approves requirements.';

  if (FILE_TOOLS.has(input.tool_name)) {
    const target = ti.file_path || ti.notebook_path;
    if (!target) return null;
    const abs = path.resolve(projectDir, target);
    const rel = relative(projectDir, target);
    if (protectedRecord(projectDir, rel)) return recordDenial(`${rel} is a run record or project setting`);
    if (!isTest(rel)) return null;
    if (input.tool_name === 'Write' && !fs.existsSync(abs)) return null;
    const problems = [];
    if (declared(projectDir, rel, problems)) return null;
    if (problems.length) {
      return `Waypoint: ${rel} is declared, but not in a run whose declarations count: ${problems.join('; ')}. ` +
        'A declaration counts only in the run for the checked-out branch, against the requirements the user ' +
        'approved; if they need to change, end with STATUS: needs-clarification.';
    }
    const slug = slugHint(projectDir);
    return `Waypoint: ${rel} is a test file, and ${name} may change an existing test only after declaring it ` +
      '(STANDARDS.md, "Protecting test expectations"). Fix the implementation, not the expectation. ' +
      'Only if the test contradicts an approved requirement, first add this line to ' +
      `.workflow/${slug}/test-changes.md, then retry:\n  - ${rel} — REQ-NNN — <what the expectation got wrong>\n` +
      "(the REQ-NNN must be in that run's requirements.md; for an edit that keeps every assertion identical, write " +
      '`mechanical` instead of REQ-NNN). List the change under TEST_CHANGES too: every test change is ' +
      'independently reviewed, and a rejected one is reverted. If the requirements don\'t settle it, end with ' +
      'STATUS: needs-clarification instead.';
  }

  if (input.tool_name === 'Bash') {
    const command = String(ti.command || '');
    if (!CHANGING.test(command)) return null;
    const dirVerb = DIRECTORY_VERBS.test(command);
    const words = command.split(/[\s"'`;|&()<>=]+/).filter(Boolean);
    const tokens = words
      // A script name after a package manager (`npm test`, `npm run test:e2e`) isn't a path.
      .filter((w, i) => !/^(npm|yarn|pnpm|bun|run)$/.test(words[i - 1] || ''))
      .map((raw) => {
        const strip = (p) => p.replace(/(.)\/+$/, '$1');
        const rel = relative(projectDir, strip(raw));
        // A glob stands for files in its directory: check that directory too.
        const glob = /[*?[]/.test(raw);
        const literal = glob ? raw.slice(0, Math.max(0, raw.slice(0, raw.search(/[*?[]/)).lastIndexOf('/'))) : raw;
        const dirRel = glob ? relative(projectDir, strip(literal) || '.') : rel;
        // A bare word counts as a directory only for a command that acts on directories (so
        // `npm test | tee out.log` isn't read as touching test/), or when it's written as a path.
        const pathLike = glob || /[/\\]/.test(raw) || raw === '.' || raw === '..';
        return { raw, rel, dirRel, dir: dirRel != null && (dirVerb || pathLike) && isDirectory(projectDir, dirRel) };
      });
    const record = tokens.find((t) => protectedRecord(projectDir, t.rel) || (t.dir && holdsRecord(t.dirRel)));
    if (record) {
      const where = record.dir && holdsRecord(record.dirRel);
      return recordDenial(`this command may change ${where ? record.dirRel || 'the project directory' : record.rel}, ` +
        `${where ? 'which holds the run records or project settings' : 'a run record or project setting'}`);
    }
    const hit = tokens.find((t) => isTest(t.rel) || (t.dir && holdsTest(projectDir, t.dirRel, isTest)));
    if (!hit) return null;
    const what = isTest(hit.rel) ? `${hit.rel}, a test file` : `${hit.dirRel || 'the project directory'}, which holds test files`;
    return `Waypoint: this command may change ${what}, and ${name} changes test files only with ` +
      'Edit or Write, after declaring the change (STANDARDS.md, "Protecting test expectations"). Run tests and ' +
      'read files with Bash as usual; to change a test, use Edit, and the hook will say what to declare.';
  }
  return null;
}

/** Content hash of every test file and run record (not the baselines or declarations), by path. */
function snapshot(projectDir) {
  const patterns = testPatterns(projectDir);
  const isTest = (rel) => patterns.some((re) => re.test(rel));
  const files = walk(projectDir, '');
  if (files == null) return null;
  const out = {};
  for (const rel of files) {
    const lower = rel.toLowerCase();
    if (lower.startsWith(`${BASELINES}/`) || /^\.workflow\/[^/]+\/test-changes\.md$/.test(lower)) continue;
    const record = lower === '.waypoint/config.json' || lower.startsWith('.workflow/');
    if (!record && !isTest(rel)) continue;
    const buf = fs.readFileSync(path.join(projectDir, rel));
    out[rel] = { record, hash: crypto.createHash('sha1').update(buf).digest('hex') };
  }
  return out;
}

const baselineFile = (projectDir, agentId) =>
  path.join(projectDir, BASELINES, `${String(agentId).replace(/[^\w.-]/g, '_')}.json`);

/** SubagentStart: record what the guarded agent starts from. Never blocks. */
function recordBaseline(input, env = process.env) {
  if (!guardedName(input) || !input.agent_id) return;
  const projectDir = projectOf(input, env);
  const files = snapshot(projectDir);
  if (!files) return; // too big to snapshot: PreToolUse and the orchestrator's diff check remain
  const file = baselineFile(projectDir, input.agent_id);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ files }));
}

/**
 * SubagentStop: the problems with what the guarded agent changed since its baseline (test files
 * changed or deleted without a valid declaration, run records changed or added), or [] if none.
 */
function boundaryProblems(input, env = process.env) {
  if (!guardedName(input) || !input.agent_id) return [];
  const projectDir = projectOf(input, env);
  const file = baselineFile(projectDir, input.agent_id);
  const raw = read(file);
  if (raw == null) return []; // no baseline (the hook arrived mid-run): nothing to compare
  const before = JSON.parse(raw).files;
  const now = snapshot(projectDir);
  if (!now) return [];
  const problems = [];
  const branch = currentBranch(projectDir);
  for (const [rel, { record, hash }] of Object.entries(before)) {
    const after = now[rel];
    if (after && after.hash === hash) continue;
    const how = after ? 'changed' : 'deleted';
    if (record) problems.push(`${rel} (a run record or project setting) was ${how}`);
    else if (!declared(projectDir, rel, [], branch)) problems.push(`${rel} (an existing test file) was ${how} without a valid declaration`);
  }
  for (const [rel, { record }] of Object.entries(now)) {
    if (record && !before[rel]) problems.push(`${rel} (a run record) was created`);
  }
  return problems;
}

function main() {
  let input;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { process.exit(0); }
  const event = input.hook_event_name || 'PreToolUse';
  if (event === 'SubagentStart') {
    try { recordBaseline(input); } catch (e) { process.stderr.write(`Waypoint: couldn't record a baseline: ${e.message}\n`); }
    process.exit(0);
  }
  if (event === 'SubagentStop') {
    let problems = [];
    try { problems = boundaryProblems(input); } catch (e) { process.stderr.write(`Waypoint: couldn't check the agent's changes: ${e.message}\n`); }
    const projectDir = projectOf(input, process.env);
    // Keep the agent running once to put it right; if it stops again with problems left, let it
    // go: its report goes to the orchestrator, whose diff check (gate G3) catches the rest.
    if (problems.length && !input.stop_hook_active) {
      hookOutput('SubagentStop', {
        decision: 'block',
        reason: `Waypoint: since you started, ${problems.join('; ')} (STANDARDS.md, "Protecting test expectations"). ` +
          'Restore each one (`git checkout -- <file>` for a committed file), or, for a test change an approved ' +
          'requirement justifies, declare it in the run\'s test-changes.md as the Edit tool would have asked. ' +
          'If you can\'t, list these files under TEST_CHANGES and end with STATUS: blocked.',
      });
    }
    if (input.agent_id) fs.rmSync(baselineFile(projectDir, input.agent_id), { force: true });
    process.exit(0);
  }
  let reason;
  try {
    reason = decide(input);
  } catch (e) {
    // Fail closed for a guarded agent: an unexplained allow is what this hook exists to prevent.
    if (!guardedName(input)) process.exit(0);
    reason = `Waypoint: the test-protection hook failed (${e.message}), so this ${input.tool_name} call is refused. Report it as STATUS: blocked.`;
  }
  if (reason) hookOutput('PreToolUse', { permissionDecision: 'deny', permissionDecisionReason: reason });
  process.exit(0);
}

if (require.main === module) main();

module.exports = { decide, recordBaseline, boundaryProblems, globToRegex, protectedRecord, DEFAULT_TEST_FILES, GUARDED };
