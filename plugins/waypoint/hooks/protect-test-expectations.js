#!/usr/bin/env node
'use strict';

/**
 * PreToolUse hook: enforces STANDARDS.md's "Protecting test expectations" for the agents that may
 * change a test only with a declared justification — bug-fixer, implementer and qa-reviewer —
 * instead of relying on them to follow the prose.
 *
 * For a tool call one of those agents makes (the hook input's `agent_type`), it denies:
 *   - Edit, MultiEdit, NotebookEdit, or Write over an existing file, on a test file that isn't
 *     declared in a `.workflow/<slug>/test-changes.md` line naming that file and either a REQ-NNN
 *     that run's requirements.md really contains, or `mechanical`, plus a reason;
 *   - a Bash command that looks file-changing and names a test file (the hook can't see what such
 *     a command would change, so test files are changed with Edit/Write, where it can).
 * Creating a new test file is allowed: adding a test doesn't weaken one. Test authors, the main
 * thread and every other agent are untouched.
 *
 * A declaration makes a change visible, not acceptable: the orchestrator still has every test
 * change independently reviewed (SKILL.md, "Protecting test expectations"), and now has a record
 * written before the edit to check the agent's TEST_CHANGES report against.
 *
 * Test files: `.waypoint/config.json`'s optional `testFiles` globs, else DEFAULT_TEST_FILES.
 * Exit 0 always; a denial is the JSON `permissionDecision: "deny"` on stdout.
 */

const fs = require('fs');
const path = require('path');

const GUARDED = new Set(['bug-fixer', 'implementer', 'qa-reviewer']);
const DEFAULT_TEST_FILES = [
  '**/*.test.*', '**/*.spec.*', '**/__tests__/**', 'tests/**', 'test/**', 'e2e/**',
  '**/*.feature', '**/*.stories.*',
];
// Not visual baselines or snapshot files: implementer updates the baselines its design names at
// Step 8 without a declaration, and they change through the test runner's update command, which
// this hook can't see. The orchestrator's diff check and review cover them.
const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
// Bash that may change files. Restoring committed content (git checkout/restore) is allowed: it
// can only put an expectation back.
const CHANGING = /\bsed\s+(-\w*i|--in-place)|\bperl\s+-\w*i|\b(tee|mv|cp|rm|truncate|patch|dd|install)\b|\bnode\s+(-e|--eval|-p|--print)\b|\bpython3?\b|\bgit\s+(apply|am|stash|cherry-pick|revert|merge|rebase|mv|rm)\b|(^|[^0-9&>])>{1,2}\s*(?!&)\S/;

/** A glob (`**`, `*`, `?`) as an anchored regex over a /-separated relative path. */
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
  return new RegExp(`^${re}$`);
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

/** The path relative to the project, /-separated, or null if it's outside it. */
function relative(projectDir, p) {
  const abs = path.resolve(projectDir, p);
  const rel = posix(path.relative(projectDir, abs));
  return rel && !rel.startsWith('../') && rel !== '..' && !path.isAbsolute(rel) ? rel : null;
}

/** The run directories under .workflow/ (each a slug), newest first. */
function runDirs(projectDir) {
  const root = path.join(projectDir, '.workflow');
  let names = [];
  try { names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return []; }
  return names.map((n) => path.join(root, n));
}

const DECLARATION = /^\s*[-*]\s*`?([^`\s]+)`?\s+(?:—|–|-{1,2})\s+(REQ-\d{3}|mechanical)\s+(?:—|–|-{1,2})\s+(\S.{9,})$/i;

/** Whether `rel` is declared in some run's test-changes.md with a valid citation and a reason. */
function declared(projectDir, rel) {
  for (const dir of runDirs(projectDir)) {
    let text;
    try { text = fs.readFileSync(path.join(dir, 'test-changes.md'), 'utf8'); } catch { continue; }
    let reqs = null;
    try { reqs = fs.readFileSync(path.join(dir, 'requirements.md'), 'utf8'); } catch { /* checked below */ }
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(DECLARATION);
      if (!m || posix(m[1]).replace(/^\.\//, '') !== rel) continue;
      if (/^mechanical$/i.test(m[2])) return true;
      if (reqs && new RegExp(`\\b${m[2].toUpperCase()}\\b`).test(reqs)) return true;
    }
  }
  return false;
}

function slugHint(projectDir) {
  const dirs = runDirs(projectDir).filter((d) => fs.existsSync(path.join(d, 'requirements.md')));
  return dirs.length === 1 ? path.basename(dirs[0]) : '<slug>';
}

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
  }));
  process.exit(0);
}

function decide(input, env = process.env) {
  const agent = String(input.agent_type || '');
  const [plugin, name] = agent.includes(':') ? agent.split(':') : ['waypoint', agent];
  if (plugin !== 'waypoint' || !GUARDED.has(name)) return null;
  const projectDir = env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const patterns = testPatterns(projectDir);
  const isTest = (rel) => rel != null && patterns.some((re) => re.test(rel));
  const ti = input.tool_input || {};
  const slug = slugHint(projectDir);

  if (FILE_TOOLS.has(input.tool_name)) {
    const target = ti.file_path || ti.notebook_path;
    if (!target) return null;
    const abs = path.resolve(projectDir, target);
    const rel = relative(projectDir, target);
    if (!isTest(rel)) return null;
    if (input.tool_name === 'Write' && !fs.existsSync(abs)) return null;
    if (declared(projectDir, rel)) return null;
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
    const tokens = command.split(/[\s"'`;|&()<>=]+/).filter(Boolean).map((t) => relative(projectDir, t));
    const hit = tokens.find(isTest);
    if (!hit) return null;
    return `Waypoint: this command may change ${hit}, a test file, and ${name} changes test files only with ` +
      'Edit or Write, after declaring the change (STANDARDS.md, "Protecting test expectations"). Run tests and ' +
      'read files with Bash as usual; to change a test, use Edit, and the hook will say what to declare.';
  }
  return null;
}

function main() {
  let input;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { process.exit(0); }
  let reason;
  try {
    reason = decide(input);
  } catch (e) {
    // Fail closed for a guarded agent: an unexplained allow is what this hook exists to prevent.
    const agent = String(input.agent_type || '').split(':').pop();
    if (!GUARDED.has(agent)) process.exit(0);
    reason = `Waypoint: the test-protection hook failed (${e.message}), so this ${input.tool_name} call is refused. Report it as STATUS: blocked.`;
  }
  if (reason) deny(reason);
  process.exit(0);
}

if (require.main === module) main();

module.exports = { decide, globToRegex, DEFAULT_TEST_FILES, GUARDED };
