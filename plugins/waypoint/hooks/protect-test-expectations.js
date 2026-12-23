#!/usr/bin/env node
'use strict';

/**
 * Enforces STANDARDS.md's "Protecting test expectations", and each Waypoint agent's write scope,
 * instead of relying on the agents to follow the prose. One script, three hook events; this file
 * only reads the hook input and dispatches it. The rules live in lib/:
 *
 *   - agents.js        which agents are Waypoint's, and what each may write (SCOPES);
 *   - files.js         which files are tests, and which are protected run records;
 *   - runs.js          which .workflow/<slug>/ run is active, and whether its declarations count;
 *   - declarations.js  whether a test change is declared in that run's test-changes.md;
 *   - shell.js         which paths a file-changing Bash command may touch;
 *   - decide.js        PreToolUse: whether to refuse a tool call;
 *   - boundary.js      SubagentStart/SubagentStop: the baseline, and what changed since it;
 *   - integrity.js     the outcome of each stop, in .workflow/.integrity.jsonl;
 *   - paths.js, git.js resolving paths and globs, and the git queries the rest makes.
 *
 * PreToolUse refuses a tool call outside the agent's scope (decide.js). SubagentStop, finding
 * problems since the agent's start (boundary.js), keeps the agent running once with the list, to
 * restore or declare them; when the agent does stop, the outcome is appended to the integrity log
 * (integrity.js).
 *
 * Exit 0 always; a denial is JSON on stdout.
 */

const fs = require('fs');
const { read, projectOf, globToRegex } = require('./lib/paths');
const { short } = require('./lib/git');
const { DEFAULT_TEST_FILES, protectedRecord } = require('./lib/files');
const { SCOPES, DECLARING, agentOf } = require('./lib/agents');
const { decide } = require('./lib/decide');
const { baselineFile, recordBaseline, boundaryCheck, boundaryProblems } = require('./lib/boundary');
const { recordIntegrity } = require('./lib/integrity');

function hookOutput(event, fields) {
  process.stdout.write(JSON.stringify(event === 'SubagentStop' ? fields
    : { hookSpecificOutput: { hookEventName: event, ...fields } }));
  process.exit(0);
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
