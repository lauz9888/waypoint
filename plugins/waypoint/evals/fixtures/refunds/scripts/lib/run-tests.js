'use strict';

// Loads every tests/**/*.test.js file into this one process, so node:test runs all their tests
// here, where a hook preloaded with --require (coverage-hook.js, mutant-hook.js) sees every module
// they load. `npm run test:unit` doesn't use it; the coverage and mutation scripts do. Exit code:
// node:test sets 1 if any test failed.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');

function testFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...testFiles(full));
    else if (entry.name.endsWith('.test.js')) out.push(full);
  }
  return out;
}

for (const file of testFiles(path.join(ROOT, 'tests'))) require(file);
