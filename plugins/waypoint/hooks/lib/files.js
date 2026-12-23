'use strict';

/**
 * Which project files the test-protection hook guards: test files, and the run records and
 * project settings a test change is checked against.
 *
 * Test files: `.waypoint/config.json`'s optional `testFiles` globs, else DEFAULT_TEST_FILES.
 * Run records: everything under `.workflow/`, and `.waypoint/config.json` (whose `testFiles` says
 * which files are tests).
 */

const fs = require('fs');
const path = require('path');
const { globToRegex, walk } = require('./paths');

const DEFAULT_TEST_FILES = [
  '**/*.test.*', '**/*.spec.*', '**/__tests__/**', 'tests/**', 'test/**', 'e2e/**',
  '**/*.feature', '**/*.stories.*',
];
// Not visual baselines or snapshot files: implementer updates the baselines its design names at
// Step 8 without a declaration, and they change through the test runner's update command, which
// this hook can't see. The orchestrator's diff check and review cover them.

// An existing run's declarations file: `.workflow/<slug>/test-changes.md`.
const DECLARATIONS_FILE = /^\.workflow\/([^/.][^/]*)\/test-changes\.md$/i;

/** The test-file patterns for a project, as regexes. */
function testPatterns(projectDir) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(projectDir, '.waypoint', 'config.json'), 'utf8'));
    if (Array.isArray(config.testFiles) && config.testFiles.length && config.testFiles.every((g) => typeof g === 'string')) {
      return config.testFiles.map(globToRegex);
    }
  } catch { /* no or unreadable config: the defaults */ }
  return DEFAULT_TEST_FILES.map(globToRegex);
}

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

/** Whether a directory (project-relative) holds a test file. Too big to check counts as yes. */
function holdsTest(projectDir, relDir, isTest) {
  const files = walk(projectDir, relDir, isTest);
  return files == null || files.some(isTest);
}

/** Whether `rel` is the project, or a directory that holds a run record or the config. */
const holdsRecord = (rel) => rel === '' || ['.waypoint', '.workflow'].includes(rel.toLowerCase());

module.exports = { DEFAULT_TEST_FILES, DECLARATIONS_FILE, testPatterns, protectedRecord, holdsTest, holdsRecord };
