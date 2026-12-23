'use strict';

/**
 * Agent identity and write scopes.
 *
 * Every `waypoint:` agent has an entry in SCOPES saying what it may write; a `waypoint:` agent
 * with no entry may write nothing in the project. Agents of other plugins, built-in agents and the
 * main thread (the orchestrator) are untouched. There are two kinds of scope:
 *   - code agents (the test authors, implementer, bug-fixer, qa-reviewer) may write any project
 *     file except the run records and project settings, plus the run files their entry
 *     names; implementer, bug-fixer and qa-reviewer (`declares`) may change an existing test file
 *     only after declaring it, and may write their run's `test-changes.md` to do so;
 *   - every other agent may write only the paths its entry names (never a test file through a
 *     path glob), plus the named files of its own run: requirements-analyst its run's
 *     requirements.md, solution-designer its design.md and ADRs, docs-updater the READMEs, docs/,
 *     wiki/ and the wiki clone, the report agents their reports, and solution-reviewer nothing.
 */

const { globToRegex } = require('./paths');
const { currentBranch } = require('./git');
const { testPatterns, protectedRecord } = require('./files');
const { activeRuns } = require('./runs');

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

module.exports = { SCOPES, DECLARING, agentOf, describeScope, checker };
