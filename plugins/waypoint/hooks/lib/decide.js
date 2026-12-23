'use strict';

/**
 * PreToolUse: whether to refuse one tool call a Waypoint agent makes (the hook input's
 * `agent_type`). Denies:
 *   - Edit, MultiEdit, NotebookEdit or Write on a path outside the agent's scope;
 *   - for a code agent, any change to the run records a declaration is checked against:
 *     everything under `.workflow/` except an existing run's `test-changes.md` (for the agents
 *     that declare) and the run files its scope names (so not requirements.md, design.md, or
 *     state.md, which holds `requirements-approved-hash`, and not a new run directory), and
 *     `.waypoint/config.json`, whose `testFiles` says which files are tests;
 *   - for an agent that declares, Edit/Write over an existing test file that isn't declared in the
 *     active run's test-changes.md (declarations.js);
 *   - a Bash command that looks file-changing and names a path the agent may not change that way:
 *     for a scoped agent, any existing project path outside its scope; for a code agent, a run
 *     record or a directory holding one; for an agent that declares, also a test file or a
 *     directory holding one (the hook can't see what such a command would change, so test files
 *     are changed with Edit/Write, where it can).
 * Creating a new test file is allowed for code agents: adding a test doesn't weaken one.
 */

const fs = require('fs');
const path = require('path');
const { relative, projectOf } = require('./paths');
const { currentBranch, headCommit, short } = require('./git');
const { holdsTest, holdsRecord } = require('./files');
const { slugHint } = require('./runs');
const { declared } = require('./declarations');
const { agentOf, describeScope, checker } = require('./agents');
const { changedTargets } = require('./shell');

const FILE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

/** The reason to deny this PreToolUse input, or null to allow it. */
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
    const tokens = changedTargets(projectDir, String(ti.command || ''), { inScope, dirInScope });
    if (!tokens) return null;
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

module.exports = { FILE_TOOLS, decide };
