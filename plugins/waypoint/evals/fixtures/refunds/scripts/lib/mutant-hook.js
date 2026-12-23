'use strict';

// Preloaded (--require) into the process that runs the tests for one mutant: when the tests load
// MUTANT_FILE, they get MUTANT_SOURCE (the mutated text) instead of what's on disk. The file
// itself is never touched.

const Module = require('node:module');
const path = require('node:path');

const target = path.resolve(process.env.MUTANT_FILE);
const source = process.env.MUTANT_SOURCE;
const loadJs = Module._extensions['.js'];

Module._extensions['.js'] = function load(module, filename) {
  if (path.resolve(filename) === target) return module._compile(source, filename);
  return loadJs(module, filename);
};
