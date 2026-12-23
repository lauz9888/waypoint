'use strict';

/**
 * Test-change declarations: whether an existing test file is declared in the active run's
 * `.workflow/<slug>/test-changes.md` with a line naming that file, either a REQ-NNN that run's
 * requirements.md really contains or `mechanical`, a reason, and the commit the declaration was
 * made against (`@<HEAD sha>`): a declaration counts only until the next commit, so each committed
 * test change needs its own.
 *
 * A declaration makes a change visible, not acceptable: the orchestrator still has every test
 * change independently reviewed (SKILL.md, "Protecting test expectations"), and now has a record
 * written before the edit to check the agent's TEST_CHANGES report against.
 */

const path = require('path');
const { posix, read } = require('./paths');
const { currentBranch, headCommit, short } = require('./git');
const { runDirs, runProblem } = require('./runs');

// `- <file> — REQ-NNN|mechanical — <reason> — @<sha>`; the commit is optional here so that a line
// without one is still recognised (and refused with a reason).
const SEP = String.raw`\s+(?:—|–|-{1,2})\s+`;
const DECLARATION = new RegExp(String.raw`^\s*[-*]\s*` + '`?([^`\\s]+)`?' + SEP + String.raw`(REQ-\d{3}|mechanical)` + SEP +
  String.raw`(\S.{9,}?)(?:` + SEP + '`?@([0-9a-f]{7,40})`?' + String.raw`)?\s*$`, 'i');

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

module.exports = { DECLARATION, declared };
