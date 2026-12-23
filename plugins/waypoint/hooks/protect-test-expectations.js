#!/usr/bin/env node
'use strict';

/**
 * Enforces STANDARDS.md's "Protecting test expectations", and each Waypoint agent's write scope,
 * instead of relying on the agents to follow the prose. One script, three hook events.
 *
 * Every `waypoint:` agent has an entry in SCOPES saying what it may write; a `waypoint:` agent
 * with no entry may write nothing in the project. Agents of other plugins, built-in agents and the
 * main thread (the orchestrator) are untouched. There are two kinds of scope:
 *   - code agents (the test authors, implementer, bug-fixer, qa-reviewer) may write any project
 *     file except the run records and project settings below, plus the run files their entry
 *     names; implementer, bug-fixer and qa-reviewer (`declares`) may change an existing test file
 *     only after declaring it, and may write their run's `test-changes.md` to do so;
 *   - every other agent may write only the paths its entry names (never a test file through a
 *     path glob), plus the named files of its own run: requirements-analyst its run's
 *     requirements.md, solution-designer its design.md and ADRs, docs-updater the READMEs, docs/,
 *     wiki/ and the wiki clone, the report agents their reports, and solution-reviewer nothing.
 *
 * PreToolUse, for a tool call one of those agents makes (the hook input's `agent_type`), denies:
 *   - Edit, MultiEdit, NotebookEdit or Write on a path outside the agent's scope;
 *   - for a code agent, any change to the run records a declaration is checked against:
 *     everything under `.workflow/` except an existing run's `test-changes.md` (for the agents
 *     that declare) and the run files its scope names (so not requirements.md, design.md, or
 *     state.md, which holds `requirements-approved-hash`, and not a new run directory), and
 *     `.waypoint/config.json`, whose `testFiles` says which files are tests;
 *   - for an agent that declares, Edit/Write over an existing test file that isn't declared in the
 *     active run's `.workflow/<slug>/test-changes.md` with a line naming that file, either a
 *     REQ-NNN that run's requirements.md really contains or `mechanical`, a reason, and the
 *     commit the declaration was made against (`@<HEAD sha>`): a declaration counts only until
 *     the next commit, so each committed test change needs its own;
 *   - a Bash command that looks file-changing and names a path the agent may not change that way:
 *     for a scoped agent, any existing project path outside its scope; for a code agent, a run
 *     record or a directory holding one; for an agent that declares, also a test file or a
 *     directory holding one (the hook can't see what such a command would change, so test files
 *     are changed with Edit/Write, where it can).
 * Creating a new test file is allowed for code agents: adding a test doesn't weaken one.
 *
 * SubagentStart and SubagentStop are the backstop for what PreToolUse can't see (a script the
 * agent wrote and ran, a command pattern it doesn't know): at start the hook records the commit
 * checked out and the content hash of every test file, every run record and every file git reports
 * as changed or untracked in `.workflow/.baselines/<agent_id>.json` (itself a protected record); at
 * stop it compares those, plus every file that differs between the starting commit and HEAD (so a
 * change the agent committed counts too), and if an existing test file changed without a valid
 * declaration (agents that declare), a run record changed outside the agent's scope, or (scoped
 * agents) any file changed outside its scope, it keeps the agent running once with the list, to
 * restore or declare them. When the agent does stop, the hook appends the outcome to
 * `.workflow/.integrity.jsonl`: `verified`, `violations` (with what's left) or `unverified` (no
 * baseline, a project too big to snapshot, a starting commit git can't find, the check failing),
 * so being unable to check is never recorded as passing. The orchestrator reads it after every
 * Waypoint agent (SKILL.md, "Agent integrity results"); its own diff check (gate G3) still follows.
 *
 * The active run is the open run (state.md's status isn't `complete` or
 * `delivered-pending-actions`) whose state.md records the branch that's checked out (`branch:`,
 * from Step 4); before Step 4 creates the branch, the open runs that record no branch yet. A
 * declaration counts only in the run for the checked-out branch, its requirements approved
 * (state.md records `requirements-approved-hash`), and requirements.md still with that hash: a
 * REQ-NNN added after approval, or cited from another run, cites nothing.
 *
 * Paths are resolved through symbolic links, and path patterns match case-insensitively, so an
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

/**
 * What each Waypoint agent may write. `code`: any project file but the run records and project
 * settings; `declares`: may change an existing test only after declaring it (and may write its
 * run's test-changes.md); `runFiles`: files it may write in the active run's .workflow/<slug>/;
 * `paths`: globs it may write (never a test file). Derived from each agent's .md and the step of
 * skills/ship-feature/SKILL.md that spawns it.
 */
const SCOPES = {
  'unit-test-author': { code: true },
  'e2e-test-author': { code: true },
  'bdd-test-author': { code: true },
  implementer: { code: true, declares: true },
  'bug-fixer': { code: true, declares: true },
  // qa-reviewer updates traceability.md's QA-verdict column (its step 1).
  'qa-reviewer': { code: true, declares: true, runFiles: ['traceability.md'] },
  'requirements-analyst': { runFiles: ['requirements.md'] },
  // A design that introduces a dependency or pattern adds an ADR (solution-designer.md, step 3).
  'solution-designer': { runFiles: ['design.md'], paths: ['docs/adr/**'] },
  'solution-reviewer': {},
  // docs-updater clones the project's wiki into .workflow/wiki-scratch (docs-updater.md, step 2).
  'docs-updater': { paths: ['**/README.md', 'docs/**', 'wiki/**', '.workflow/wiki-scratch/**'] },
  'report-generator': { paths: ['reports/*.md'] },
  'quality-reporter': { paths: ['reports/metrics/**'] },
};
const DECLARING = Object.keys(SCOPES).filter((n) => SCOPES[n].declares);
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
// One JSON line per Waypoint agent that stopped: what the boundary check found, for the orchestrator.
const INTEGRITY_LOG = '.workflow/.integrity.jsonl';
const DECLARATIONS_FILE = /^\.workflow\/([^/.][^/]*)\/test-changes\.md$/i;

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
 * and .waypoint/config.json, except — when `declarations` is true, for the agents that declare —
 * `test-changes.md` in a run directory that already has a requirements.md. Case-insensitive, for
 * case-insensitive file systems.
 */
function protectedRecord(projectDir, rel, declarations = true) {
  if (rel == null || rel === '') return false;
  const lower = rel.toLowerCase();
  if (lower === '.waypoint/config.json') return true;
  if (lower !== '.workflow' && !lower.startsWith('.workflow/')) return false;
  const m = rel.match(DECLARATIONS_FILE);
  return !(declarations && m && fs.existsSync(path.join(projectDir, '.workflow', m[1], 'requirements.md')));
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

/** The commit checked out (full sha, lower case), or null (not a git repo, or no commit yet). */
function headCommit(projectDir) {
  const git = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: projectDir, encoding: 'utf8' });
  return (git.status === 0 && git.stdout.trim().toLowerCase()) || null;
}

/** The `branch:` a run's state.md records (Step 4), or null. Not `branch-coverage-percent`. */
const recordedBranch = (state) => {
  const m = state.match(/^[\s*`-]*branch`?\s*:\s*`?([^\s`]+)`?\s*$/im);
  return m ? m[1] : null;
};

const finished = (state) => /^\W*status\W+(complete|delivered-pending-actions)\b/im.test(state);

/**
 * The slugs of the active run(s): the open runs whose state.md records the checked-out branch,
 * or, if there are none (before Step 4 creates the branch), the open runs that record no branch.
 */
function activeRuns(projectDir, branch) {
  const open = runDirs(projectDir)
    .map((d) => ({ slug: path.basename(d), state: read(path.join(d, 'state.md')) }))
    .filter((r) => r.state != null && !finished(r.state));
  const mine = open.filter((r) => branch && recordedBranch(r.state) === branch);
  return (mine.length ? mine : open.filter((r) => !recordedBranch(r.state))).map((r) => r.slug);
}

/**
 * Why a run's declarations can't count (a string), or null if they can: it has no requirements.md,
 * is finished, its requirements were never approved or changed since, or it isn't the run for the
 * branch that's checked out.
 */
function runProblem(projectDir, dir, branch) {
  const reqsFile = path.join(dir, 'requirements.md');
  if (!fs.existsSync(reqsFile)) return 'has no requirements.md';
  const state = read(path.join(dir, 'state.md')) || '';
  if (finished(state)) return 'is finished';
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

// `- <file> — REQ-NNN|mechanical — <reason> — @<sha>`; the commit is optional here so that a line
// without one is still recognised (and refused with a reason).
const SEP = String.raw`\s+(?:—|–|-{1,2})\s+`;
const DECLARATION = new RegExp(String.raw`^\s*[-*]\s*` + '`?([^`\\s]+)`?' + SEP + String.raw`(REQ-\d{3}|mechanical)` + SEP +
  String.raw`(\S.{9,}?)(?:` + SEP + '`?@([0-9a-f]{7,40})`?' + String.raw`)?\s*$`, 'i');

const short = (sha) => (sha ? sha.slice(0, 7) : null);

/**
 * Whether `rel` is declared in the active run's test-changes.md with a valid citation, a reason,
 * and the commit that's checked out. `why.runs` collects why a run that declares `rel` was passed
 * over, `why.lines` why the active run's lines for it don't count, for the message.
 */
function declared(projectDir, rel, why = { runs: [], lines: [] }, branch = currentBranch(projectDir), head = headCommit(projectDir)) {
  const same = (m) => m && posix(m[1]).replace(/^\.\//, '').toLowerCase() === rel.toLowerCase();
  for (const dir of runDirs(projectDir)) {
    const text = read(path.join(dir, 'test-changes.md'));
    if (text == null) continue;
    const lines = text.split(/\r?\n/);
    if (!lines.some((line) => same(line.match(DECLARATION)))) continue;
    const problem = runProblem(projectDir, dir, branch);
    if (problem) { why.runs.push(`.workflow/${path.basename(dir)} ${problem}`); continue; }
    const reqs = read(path.join(dir, 'requirements.md'));
    for (const line of lines) {
      const m = line.match(DECLARATION);
      if (!same(m)) continue;
      const cites = /^mechanical$/i.test(m[2]) || (reqs && new RegExp(`\\b${m[2].toUpperCase()}\\b`).test(reqs));
      if (!cites) continue;
      const at = m[4] ? m[4].toLowerCase() : null;
      // A declaration covers the change made on top of the commit it names, until the next one.
      if (head ? at && head.startsWith(at) : !at) return true;
      why.lines.push(at
        ? `its declaration names commit ${at}, but ${head ? `HEAD is now ${short(head)}` : 'there is no commit yet'}`
        : `its declaration names no commit (\`@${short(head)}\`)`);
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

/**
 * The Waypoint agent for this input, `{ name, scope, known }`, or null for the main thread, another
 * plugin's agent, and a built-in agent. A bare name counts only if it's one of Waypoint's agents;
 * a `waypoint:` agent missing from SCOPES gets an empty scope (it may write nothing).
 */
function agentOf(input) {
  const agent = String(input.agent_type || '');
  if (!agent) return null;
  const i = agent.indexOf(':');
  const name = i >= 0 ? agent.slice(i + 1) : agent;
  const known = Object.prototype.hasOwnProperty.call(SCOPES, name);
  if (i < 0 ? !known : agent.slice(0, i) !== 'waypoint') return null;
  return { name, scope: known ? SCOPES[name] : {}, known };
}

/** A scope's writable paths in words, for a message. */
function describeScope({ scope, known }) {
  if (!known) return 'nothing in the project (it has no write scope in the test-protection hook)';
  const parts = [...(scope.paths || []), ...(scope.runFiles || []).map((f) => `its run's .workflow/<slug>/${f}`)];
  return parts.length ? `${parts.join(', ')} (and no test file)` : 'nothing in the project: it reviews and reports, and changes no file';
}

const projectOf = (input, env) => env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

/**
 * The checks for one agent in one project: `inScope(rel)` (a file its scope names),
 * `dirInScope(rel)` (a directory wholly inside its scope), `isRecord`, `isTest`.
 */
function checker(projectDir, agent) {
  const { scope } = agent;
  const patterns = testPatterns(projectDir);
  const isTest = (rel) => rel != null && rel !== '' && patterns.some((re) => re.test(rel));
  const isRecord = (rel) => protectedRecord(projectDir, rel, Boolean(scope.declares));
  let runs = null;
  const active = () => { if (!runs) runs = activeRuns(projectDir, currentBranch(projectDir)).map((s) => s.toLowerCase()); return runs; };
  const globs = (scope.paths || []).map(globToRegex);
  const inScope = (rel) => {
    if (rel == null || rel === '') return false;
    const m = rel.match(/^\.workflow\/([^/.][^/]*)\/([^/]+)$/i);
    if (m && (scope.runFiles || []).some((f) => f.toLowerCase() === m[2].toLowerCase()) && active().includes(m[1].toLowerCase())) return true;
    return globs.some((re) => re.test(rel)) && !isTest(rel);
  };
  // A directory is wholly in scope when a `<dir>/**` path covers it.
  const bases = (scope.paths || []).filter((g) => g.endsWith('/**') && !/[*?]/.test(g.slice(0, -3))).map((g) => g.slice(0, -3).toLowerCase());
  const dirInScope = (rel) => rel != null && rel !== '' && bases.some((b) => rel.toLowerCase() === b || rel.toLowerCase().startsWith(`${b}/`));
  return { isTest, isRecord, inScope, dirInScope };
}

function decide(input, env = process.env) {
  const agent = agentOf(input);
  if (!agent) return null;
  const { name, scope } = agent;
  const projectDir = projectOf(input, env);
  const { isTest, isRecord, inScope, dirInScope } = checker(projectDir, agent);
  const ti = input.tool_input || {};

  const recordDenial = (what) => `Waypoint: ${what}, and ${name} may not change it: the approved requirements, the ` +
    "run's state (which records the approval's hash) and the project's test-file settings are what a test change is " +
    'checked against (STANDARDS.md, "Protecting test expectations"). If the requirements are wrong or don\'t settle ' +
    'the question, end with STATUS: needs-clarification; only the user re-approves requirements.';
  const scopeDenial = (what) => `Waypoint: ${what}, and ${name} may write only ${describeScope(agent)} ` +
    '(STANDARDS.md, "Protecting test expectations", "Agent write scopes"). Leave it unchanged, and if it needs ' +
    'changing, say so in your report for the orchestrator.';

  if (FILE_TOOLS.has(input.tool_name)) {
    const target = ti.file_path || ti.notebook_path;
    if (!target) return null;
    const abs = path.resolve(projectDir, target);
    const rel = relative(projectDir, target);
    if (rel == null) return null; // outside the project
    if (inScope(rel)) return null;
    if (!scope.code) return scopeDenial(`${rel} is outside its write scope`);
    if (isRecord(rel)) return recordDenial(`${rel} is a run record or project setting`);
    if (!scope.declares || !isTest(rel)) return null;
    if (input.tool_name === 'Write' && !fs.existsSync(abs)) return null;
    const why = { runs: [], lines: [] };
    const head = headCommit(projectDir);
    if (declared(projectDir, rel, why, currentBranch(projectDir), head)) return null;
    const slug = slugHint(projectDir);
    const line = `  - ${rel} — REQ-NNN — <what the expectation got wrong>${head ? ` — @${short(head)}` : ''}`;
    if (why.lines.length) {
      return `Waypoint: ${rel} is declared in .workflow/${slug}/test-changes.md, but ${why.lines[0]}. A declaration ` +
        'covers the change made on top of the commit it names, until the next commit, so each committed test change ' +
        `needs its own (STANDARDS.md, "Protecting test expectations"). If this change is justified too, add a new line, then retry:\n${line}`;
    }
    if (why.runs.length) {
      return `Waypoint: ${rel} is declared, but not in a run whose declarations count: ${why.runs.join('; ')}. ` +
        'A declaration counts only in the run for the checked-out branch, against the requirements the user ' +
        'approved; if they need to change, end with STATUS: needs-clarification.';
    }
    return `Waypoint: ${rel} is a test file, and ${name} may change an existing test only after declaring it ` +
      '(STANDARDS.md, "Protecting test expectations"). Fix the implementation, not the expectation. ' +
      'Only if the test contradicts an approved requirement, first add this line to ' +
      `.workflow/${slug}/test-changes.md, then retry:\n${line}\n` +
      "(the REQ-NNN must be in that run's requirements.md; for an edit that keeps every assertion identical, write " +
      '`mechanical` instead of REQ-NNN; the @ commit is the one checked out, since a declaration counts only until ' +
      'the next commit). List the change under TEST_CHANGES too: every test change is ' +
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
        const dir = dirRel != null && (dirVerb || pathLike) && isDirectory(projectDir, dirRel);
        const allowed = dir ? dirInScope(dirRel) || (glob && inScope(rel)) : inScope(rel);
        return { raw, rel, dirRel, dir, glob, allowed };
      })
      .filter((t) => !t.allowed);
    if (!scope.code) {
      // A scoped agent changes nothing outside its scope: any existing project path, record or test.
      const out = tokens.find((t) => t.dir || (t.rel != null && t.rel !== '' && !t.glob
        && (fs.existsSync(path.join(projectDir, t.rel)) || isRecord(t.rel) || isTest(t.rel))));
      if (!out) return null;
      return scopeDenial(`this command may change ${out.dir ? out.dirRel || 'the project directory' : out.rel}, outside its write scope`);
    }
    const record = tokens.find((t) => isRecord(t.rel) || (t.dir && holdsRecord(t.dirRel)));
    if (record) {
      const where = record.dir && holdsRecord(record.dirRel);
      return recordDenial(`this command may change ${where ? record.dirRel || 'the project directory' : record.rel}, ` +
        `${where ? 'which holds the run records or project settings' : 'a run record or project setting'}`);
    }
    if (!scope.declares) return null;
    const hit = tokens.find((t) => isTest(t.rel) || (t.dir && holdsTest(projectDir, t.dirRel, isTest)));
    if (!hit) return null;
    const what = isTest(hit.rel) ? `${hit.rel}, a test file` : `${hit.dirRel || 'the project directory'}, which holds test files`;
    return `Waypoint: this command may change ${what}, and ${name} changes test files only with ` +
      'Edit or Write, after declaring the change (STANDARDS.md, "Protecting test expectations"). Run tests and ' +
      'read files with Bash as usual; to change a test, use Edit, and the hook will say what to declare.';
  }
  return null;
}

/** The blob id of `rel` at `commit`, or 'deleted' if the commit has no such file (or there's no commit). */
function blobAt(projectDir, commit, rel) {
  if (!commit) return 'deleted';
  const git = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${commit}:./${rel}`], { cwd: projectDir, encoding: 'utf8' });
  return (git.status === 0 && git.stdout.trim().toLowerCase()) || 'deleted';
}

/**
 * The files (project-relative) that differ between two commits, or null if git can't say (a
 * commit no longer exists, say). `from` null is the empty tree: a repository with no commit yet.
 */
function committedChanges(projectDir, from, to) {
  if (!to || from === to) return [];
  let base = from;
  if (!base) {
    const empty = spawnSync('git', ['hash-object', '-t', 'tree', '--stdin'], { cwd: projectDir, input: '', encoding: 'utf8' });
    if (empty.status !== 0) return null;
    base = empty.stdout.trim();
  }
  const git = spawnSync('git', ['diff', '--name-only', '-z', '--no-renames', '--relative', base, to], { cwd: projectDir, encoding: 'utf8' });
  if (git.status !== 0) return null;
  return git.stdout.split('\0').filter(Boolean).map(posix);
}

/** Git blob ids (clean filters applied, as committed) for existing files, by path; {} outside git. */
function blobIds(projectDir, rels) {
  if (!rels.length) return {};
  const git = spawnSync('git', ['hash-object', '--stdin-paths'], { cwd: projectDir, input: `${rels.join('\n')}\n`, encoding: 'utf8' });
  if (git.status !== 0) return {};
  const ids = git.stdout.trim().split(/\r?\n/);
  if (ids.length !== rels.length) return {};
  return Object.fromEntries(rels.map((r, i) => [r, ids[i].toLowerCase()]));
}

/** The paths git reports as changed, staged, deleted or untracked (not ignored), or [] outside git. */
function gitChanged(projectDir) {
  const git = spawnSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd: projectDir, encoding: 'utf8' });
  if (git.status !== 0) return [];
  // Porcelain paths are relative to the repository root: keep the project's, relative to it.
  const prefix = (spawnSync('git', ['rev-parse', '--show-prefix'], { cwd: projectDir, encoding: 'utf8' }).stdout || '').trim();
  const out = [];
  const parts = git.stdout.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (entry.length < 4) continue;
    out.push(entry.slice(3));
    if (/^[RC]/.test(entry)) out.push(parts[++i]); // a rename's or copy's source follows
  }
  return out.filter((p) => p && p.startsWith(prefix)).map((p) => posix(p.slice(prefix.length)));
}

/**
 * Content hash of every test file and run record (not the baselines), and of every file git
 * reports as changed or untracked, by path. `hash` is 'deleted' for a file git reports deleted.
 */
function snapshot(projectDir) {
  const patterns = testPatterns(projectDir);
  const isTest = (rel) => patterns.some((re) => re.test(rel));
  const files = walk(projectDir, '');
  if (files == null) return null;
  const out = {};
  const hash = (rel) => {
    try { return crypto.createHash('sha1').update(fs.readFileSync(path.join(projectDir, rel))).digest('hex'); } catch { return 'deleted'; }
  };
  const add = (rel) => {
    const lower = rel.toLowerCase();
    if (out[rel] || hookOwned(lower)) return;
    const record = lower === '.waypoint/config.json' || lower.startsWith('.workflow/');
    out[rel] = { record, test: isTest(rel), declarations: DECLARATIONS_FILE.test(rel), hash: hash(rel) };
  };
  for (const rel of files) {
    const lower = rel.toLowerCase();
    if (lower === '.waypoint/config.json' || lower.startsWith('.workflow/') || isTest(rel)) add(rel);
  }
  for (const rel of gitChanged(projectDir)) add(rel);
  // The blob id too, to compare with a commit's copy when the other snapshot has none of the file.
  const ids = blobIds(projectDir, Object.keys(out).filter((rel) => out[rel].hash !== 'deleted'));
  for (const [rel, entry] of Object.entries(out)) entry.blob = entry.hash === 'deleted' ? 'deleted' : ids[rel] || null;
  return out;
}

/** The hook's own files, written by it alone and never compared: the baselines and the integrity log. */
const hookOwned = (lower) => lower.startsWith(`${BASELINES}/`) || lower === INTEGRITY_LOG;

const baselineFile = (projectDir, agentId) =>
  path.join(projectDir, BASELINES, `${String(agentId).replace(/[^\w.-]/g, '_')}.json`);

const TOO_BIG = `the project has more than ${WALK_LIMIT} entries outside .git and node_modules, too many to snapshot`;

/**
 * SubagentStart: record what a Waypoint agent starts from: the snapshot and the commit checked
 * out. A project too big to snapshot gets a baseline saying so, so the stop records the check as
 * unverified rather than skipping it. Never blocks.
 */
function recordBaseline(input, env = process.env) {
  if (!agentOf(input) || !input.agent_id) return;
  const projectDir = projectOf(input, env);
  const files = snapshot(projectDir);
  const file = baselineFile(projectDir, input.agent_id);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const base = { head: headCommit(projectDir), startedAt: new Date().toISOString() };
  fs.writeFileSync(file, JSON.stringify(files ? { ...base, files } : { ...base, unverifiable: TOO_BIG }));
}

/**
 * SubagentStop: what the agent changed since its baseline, checked against its scope, or null for
 * an input that isn't a Waypoint agent's. `result` is 'verified' (compared, nothing wrong),
 * 'violations' (`problems` lists them) or 'unverified' (`reason` says why it couldn't compare).
 * Problems: for every agent, run records changed or added outside its scope; for an agent that
 * declares, test files changed or deleted without a valid declaration; for a scoped agent, any
 * file changed, added or deleted outside its scope. Changes the agent committed count as well as
 * those it left in the working tree: every file that differs between the commit it started on and
 * the one checked out now is compared too.
 */
function boundaryCheck(input, env = process.env) {
  const agent = agentOf(input);
  if (!agent || !input.agent_id) return null;
  const { name, scope } = agent;
  const projectDir = projectOf(input, env);
  const raw = read(baselineFile(projectDir, input.agent_id));
  const head = headCommit(projectDir);
  const result = (fields) => ({ result: 'verified', problems: [], reason: null, startedHead: null, stoppedHead: head, startedAt: null, blocked: [], ...fields });
  if (raw == null) {
    return result({ result: 'unverified', reason: 'no baseline from the agent\'s start (SubagentStart didn\'t run or failed, the agent was resumed after it stopped, or the baseline was removed)' });
  }
  const baseline = JSON.parse(raw);
  const known = { startedHead: baseline.head || null, startedAt: baseline.startedAt || null, blocked: baseline.blocked || [] };
  if (baseline.unverifiable) return result({ ...known, result: 'unverified', reason: `at the agent's start, ${baseline.unverifiable}` });
  const before = baseline.files;
  const now = snapshot(projectDir);
  if (!now) return result({ ...known, result: 'unverified', reason: `at the agent's stop, ${TOO_BIG}` });
  const committed = committedChanges(projectDir, known.startedHead, head);
  if (committed == null) {
    return result({ ...known, result: 'unverified', reason: `git couldn't list what changed between the starting commit ${short(known.startedHead)} and HEAD ${short(head)}` });
  }
  const { inScope, isTest, isRecord } = checker(projectDir, agent);
  const problems = [];
  const branch = currentBranch(projectDir);
  // A file missing from one snapshot is as that side's commit has it (no commit: there is none).
  const state = (entry, commit, rel) => (entry ? entry.blob || entry.hash : (commit ? blobAt(projectDir, commit, rel) : 'clean'));
  for (const rel of new Set([...Object.keys(before), ...Object.keys(now), ...committed])) {
    const lower = rel.toLowerCase();
    if (hookOwned(lower) || inScope(rel)) continue;
    const b = before[rel];
    const n = now[rel];
    const changed = b && n ? b.hash !== n.hash : state(b, known.startedHead, rel) !== state(n, head, rel);
    if (!changed) continue;
    const existed = b ? b.hash !== 'deleted' : blobAt(projectDir, known.startedHead, rel) !== 'deleted';
    const gone = n ? n.hash === 'deleted' : !fs.existsSync(path.join(projectDir, rel));
    const how = !existed ? 'created' : gone ? 'deleted' : 'changed';
    const info = b || n || { record: isRecord(rel) || lower.startsWith('.workflow/'), test: isTest(rel), declarations: DECLARATIONS_FILE.test(rel) };
    const where = !b && !n ? ' and committed' : '';
    if (!scope.code) problems.push(`${rel} was ${how}${where}, outside what ${name} may write`);
    else if (info.record && !(info.declarations && scope.declares)) problems.push(`${rel} (a run record or project setting) was ${how}${where}`);
    else if (info.test && scope.declares && existed && !declared(projectDir, rel, undefined, branch, head)) {
      problems.push(`${rel} (an existing test file) was ${how}${where} without a valid declaration`);
    }
  }
  return result({ ...known, result: problems.length ? 'violations' : 'verified', problems });
}

/** boundaryCheck's problems alone ([] when it found none or couldn't compare). */
const boundaryProblems = (input, env = process.env) => (boundaryCheck(input, env) || { problems: [] }).problems;

/**
 * Append the boundary check's outcome to .workflow/.integrity.jsonl, one JSON object per agent
 * that stopped, so the orchestrator can tell "checked and clean" from "couldn't check" and from
 * "stopped with problems left". `corrected`: problems the agent was kept running for and resolved.
 */
function recordIntegrity(projectDir, input, check) {
  const entry = {
    version: 1,
    agentType: String(input.agent_type),
    agentId: String(input.agent_id),
    runs: activeRuns(projectDir, currentBranch(projectDir)),
    result: check.result,
    problems: check.problems,
    corrected: check.blocked.filter((p) => !check.problems.includes(p)),
    reason: check.reason,
    startedHead: check.startedHead,
    stoppedHead: check.stoppedHead,
    startedAt: check.startedAt,
    stoppedAt: new Date().toISOString(),
  };
  const file = path.join(projectDir, INTEGRITY_LOG);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(entry)}\n`);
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
    if (!agentOf(input) || !input.agent_id) process.exit(0);
    const projectDir = projectOf(input, process.env);
    const file = baselineFile(projectDir, input.agent_id);
    let check;
    try { check = boundaryCheck(input); } catch (e) {
      let blocked = [];
      try { blocked = JSON.parse(read(file) || '{}').blocked || []; } catch { /* unreadable baseline */ }
      check = { result: 'unverified', problems: [], reason: `the check failed: ${e.message}`, startedHead: null, stoppedHead: null, startedAt: null, blocked };
    }
    // Keep the agent running once to put it right, remembering what it was told; if it stops again
    // with problems left, let it go, and the integrity log records them as violations for the
    // orchestrator (whose diff check, gate G3, still follows).
    if (check.problems.length && !input.stop_hook_active) {
      try {
        const baseline = JSON.parse(read(file));
        fs.writeFileSync(file, JSON.stringify({ ...baseline, blocked: check.problems }));
      } catch { /* the block still goes out; corrected just stays empty */ }
      hookOutput('SubagentStop', {
        decision: 'block',
        reason: `Waypoint: since you started, ${check.problems.join('; ')} (STANDARDS.md, "Protecting test expectations"). ` +
          'Restore each one (`git checkout -- <file>` for a file changed in the working tree, `git checkout <starting ' +
          `commit> -- <file>${check.startedHead ? `, here ${short(check.startedHead)},` : ''} for one you committed, or ` +
          'delete a file you created), or, for a test change an approved requirement justifies, declare it in the run\'s ' +
          'test-changes.md as the Edit tool would have asked. If you can\'t, list these files in your report and end ' +
          'with STATUS: blocked: the orchestrator reads what\'s left from .workflow/.integrity.jsonl.',
      });
    }
    try { recordIntegrity(projectDir, input, check); } catch (e) {
      process.stderr.write(`Waypoint: couldn't record the agent's integrity result: ${e.message}\n`);
    }
    fs.rmSync(file, { force: true });
    process.exit(0);
  }
  let reason;
  try {
    reason = decide(input);
  } catch (e) {
    // Fail closed for a Waypoint agent: an unexplained allow is what this hook exists to prevent.
    if (!agentOf(input)) process.exit(0);
    reason = `Waypoint: the test-protection hook failed (${e.message}), so this ${input.tool_name} call is refused. Report it as STATUS: blocked.`;
  }
  if (reason) hookOutput('PreToolUse', { permissionDecision: 'deny', permissionDecisionReason: reason });
  process.exit(0);
}

if (require.main === module) main();

module.exports = {
  decide, recordBaseline, boundaryCheck, boundaryProblems, globToRegex, protectedRecord, agentOf, DEFAULT_TEST_FILES, SCOPES, DECLARING,
};
