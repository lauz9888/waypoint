'use strict';

/**
 * Baselines and the boundary check: SubagentStart and SubagentStop are the backstop for what
 * PreToolUse can't see (a script the agent wrote and ran, a command pattern it doesn't know).
 *
 * At start the hook records the commit checked out and the content hash of every test file, every
 * run record and every file git reports as changed or untracked in
 * `.workflow/.baselines/<agent_id>.json` (itself a protected record); at stop it compares those,
 * plus every file that differs between the starting commit and HEAD (so a change the agent
 * committed counts too), and reports an existing test file changed without a valid declaration
 * (agents that declare), a run record changed outside the agent's scope, or (scoped agents) any
 * file changed outside its scope.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { WALK_LIMIT, read, walk, projectOf } = require('./paths');
const { currentBranch, headCommit, short, blobAt, committedChanges, blobIds, gitChanged } = require('./git');
const { DECLARATIONS_FILE, testPatterns } = require('./files');
const { declared } = require('./declarations');
const { agentOf, checker } = require('./agents');
const { INTEGRITY_LOG } = require('./integrity');

const BASELINES = '.workflow/.baselines';

/** The hook's own files, written by it alone and never compared: the baselines and the integrity log. */
const hookOwned = (lower) => lower.startsWith(`${BASELINES}/`) || lower === INTEGRITY_LOG;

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

module.exports = { BASELINES, TOO_BIG, hookOwned, snapshot, baselineFile, recordBaseline, boundaryCheck, boundaryProblems };
