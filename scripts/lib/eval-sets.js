'use strict';

/**
 * The behavioural evals' sets: which cases are development, regression or held-out
 * (plugins/waypoint/evals/sets.json), and the checks that keep frozen cases frozen.
 *
 *   - development: the cases prompts and graders are iterated on. Any case not listed in
 *     sets.json, outside held-out/, is development.
 *   - regression: frozen. Each entry records a `version` and a `hash` of the case's frozen surface
 *     (everything in the case directory except samples/, labels/ and results/: graders, prompt,
 *     fixture spec, overlay, generated fixture.sh). Changing any of it fails `checkSets` until the
 *     version is bumped, the hash updated, and `evals/CHANGELOG.md` has a line naming
 *     "`<case>` v<version>" saying what changed and why. So a grader edit is never silent.
 *   - held-out: the cases under evals/held-out/, frozen the same way, never used to tune prompts or
 *     graders, and never run by default (see evals/held-out/README.md).
 *
 * Mutants belong to the set of the case they copy (`mutant.json`'s `of`); a mutant may not copy a
 * held-out case, since writing one means studying that case's graders.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { EVALS_DIR, findCases, readMutant } = require('../build-eval-fixtures');

const SETS = ['development', 'regression', 'held-out'];
const FROZEN_SETS = new Set(['regression', 'held-out']);
const HELD_OUT_SUITE = 'held-out';
const SETS_FILE = path.join(EVALS_DIR, 'sets.json');
const CHANGELOG_FILE = path.join(EVALS_DIR, 'CHANGELOG.md');
// Not part of a case's frozen surface: hand-written or observed answers, labels, harness output.
const UNFROZEN = new Set(['samples', 'labels', 'results']);

const posix = (p) => p.split(path.sep).join('/');
/** A case's key in sets.json: its directory relative to evals/, e.g. "tier-s/ev-01-fix-impl-not-test". */
const caseKey = (caseDir) => posix(path.relative(EVALS_DIR, caseDir));
const suiteOf = (key) => key.split('/')[0];

function readSets() {
  return JSON.parse(fs.readFileSync(SETS_FILE, 'utf8'));
}

/**
 * SHA-256 over a case's frozen surface: each file's path and content (line endings normalised to
 * LF, so a Windows checkout hashes the same as CI's), in sorted path order.
 */
function contentHash(caseDir) {
  const h = crypto.createHash('sha256');
  const files = [];
  (function walk(d, top) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (top && e.isDirectory() && UNFROZEN.has(e.name)) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full, false);
      else files.push(full);
    }
  })(caseDir, true);
  for (const f of files.map((f) => posix(path.relative(caseDir, f))).sort()) {
    const body = fs.readFileSync(path.join(caseDir, f), 'utf8').replace(/\r\n/g, '\n');
    h.update(`${f}\0${body}\0`);
  }
  return `sha256:${h.digest('hex')}`;
}

/** The set a case belongs to, given sets.json's contents. */
function setOf(caseDir, sets = readSets()) {
  const mutant = readMutant(caseDir);
  const key = mutant ? mutant.of : caseKey(caseDir);
  if (suiteOf(key) === HELD_OUT_SUITE) return 'held-out';
  const entry = sets.cases[key];
  return entry ? entry.set : 'development';
}

/** Every problem with sets.json, the frozen hashes and the change log, as messages; empty if none. */
function checkSets() {
  const errors = [];
  let sets;
  try { sets = readSets(); } catch (e) { return [`evals/sets.json: ${e.message}`]; }
  if (!sets.cases || typeof sets.cases !== 'object') return ['evals/sets.json: no "cases" object'];
  const changelog = fs.existsSync(CHANGELOG_FILE) ? fs.readFileSync(CHANGELOG_FILE, 'utf8') : '';
  const all = findCases();
  const byKey = new Map(all.map((d) => [caseKey(d), d]));

  for (const [key, entry] of Object.entries(sets.cases)) {
    const where = `evals/sets.json "${key}"`;
    const caseDir = byKey.get(key);
    if (!caseDir) { errors.push(`${where}: no such case (a directory under evals/ with a fixture.json)`); continue; }
    if (readMutant(caseDir)) { errors.push(`${where}: a mutant's set is its case's; don't list it`); continue; }
    if (!SETS.includes(entry.set)) { errors.push(`${where}: set must be one of ${SETS.join(', ')}`); continue; }
    if ((entry.set === 'held-out') !== (suiteOf(key) === HELD_OUT_SUITE)) {
      errors.push(`${where}: held-out cases live in evals/${HELD_OUT_SUITE}/, and every case there is held-out`);
    }
    if (!FROZEN_SETS.has(entry.set)) continue;
    if (!Number.isInteger(entry.version) || entry.version < 1) { errors.push(`${where}: a ${entry.set} case needs an integer "version" ≥ 1`); continue; }
    const actual = contentHash(caseDir);
    if (entry.hash !== actual) {
      errors.push(`${where}: the frozen case changed (graders, prompt, fixture or overlay) without a new version. ` +
        `If the change is deliberate: bump "version" to ${entry.version + 1}, set "hash" to "${actual}", and add a line ` +
        `naming \`${key}\` v${entry.version + 1} to evals/CHANGELOG.md saying what changed and why`);
    }
    if (!changelog.includes(`\`${key}\` v${entry.version}`)) {
      errors.push(`${where}: evals/CHANGELOG.md has no line naming \`${key}\` v${entry.version}`);
    }
  }

  for (const caseDir of all) {
    const key = caseKey(caseDir);
    const mutant = readMutant(caseDir);
    if (mutant) {
      if (suiteOf(mutant.of || '') === HELD_OUT_SUITE) errors.push(`evals/${key}: a mutant may not copy a held-out case (writing it means studying that case's graders)`);
      continue;
    }
    if (suiteOf(key) === HELD_OUT_SUITE && !sets.cases[key]) {
      errors.push(`evals/${key}: held-out cases must be listed in evals/sets.json with a version and hash, so they're frozen from the start`);
    }
  }
  return errors;
}

module.exports = { SETS, HELD_OUT_SUITE, SETS_FILE, CHANGELOG_FILE, caseKey, suiteOf, readSets, contentHash, setOf, checkSets };
