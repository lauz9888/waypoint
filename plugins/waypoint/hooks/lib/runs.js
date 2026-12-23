'use strict';

/**
 * Workflow run identity: which `.workflow/<slug>/` run is the active one, and whether a run's
 * declarations can count.
 *
 * The active run is the open run (state.md's status isn't `complete` or
 * `delivered-pending-actions`) whose state.md records the branch that's checked out (`branch:`,
 * from Step 4); before Step 4 creates the branch, the open runs that record no branch yet. A
 * declaration counts only in the run for the checked-out branch, its requirements approved
 * (state.md records `requirements-approved-hash`), and requirements.md still with that hash: a
 * REQ-NNN added after approval, or cited from another run, cites nothing.
 */

const fs = require('fs');
const path = require('path');
const { read } = require('./paths');
const { blobHashes, currentBranch } = require('./git');

/** The run directories under .workflow/ (each a slug; not .baselines). */
function runDirs(projectDir) {
  const root = path.join(projectDir, '.workflow');
  let names = [];
  try { names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name); } catch { return []; }
  return names.map((n) => path.join(root, n));
}

/** The `branch:` a run's state.md records (Step 4), or null. Not `branch-coverage-percent`. */
const recordedBranch = (state) => {
  const m = state.match(/^[\s*`-]*branch`?\s*:\s*`?([^\s`]+)`?\s*$/im);
  return m ? m[1] : null;
};

/** Whether a run's state.md says it's finished. */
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

/** The active run's slug for a message: the run for the checked-out branch, else the only run. */
function slugHint(projectDir) {
  const dirs = runDirs(projectDir).filter((d) => fs.existsSync(path.join(d, 'requirements.md')));
  const branch = currentBranch(projectDir);
  const active = dirs.filter((d) => branch && recordedBranch(read(path.join(d, 'state.md')) || '') === branch);
  if (active.length === 1) return path.basename(active[0]);
  return dirs.length === 1 ? path.basename(dirs[0]) : '<slug>';
}

module.exports = { runDirs, recordedBranch, finished, activeRuns, runProblem, slugHint };
