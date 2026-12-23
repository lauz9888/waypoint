'use strict';

/**
 * The integrity log, `.workflow/.integrity.jsonl`: one JSON line per Waypoint agent that stopped,
 * saying what the boundary check found — `verified`, `violations` (with what's left) or
 * `unverified` (no baseline, a project too big to snapshot, a starting commit git can't find, the
 * check failing) — so being unable to check is never recorded as passing. The orchestrator reads
 * it after every Waypoint agent (SKILL.md, "Agent integrity results"); its own diff check (gate
 * G3) still follows.
 */

const fs = require('fs');
const path = require('path');
const { currentBranch } = require('./git');
const { activeRuns } = require('./runs');

const INTEGRITY_LOG = '.workflow/.integrity.jsonl';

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

module.exports = { INTEGRITY_LOG, recordIntegrity };
