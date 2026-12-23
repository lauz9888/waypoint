'use strict';

// Preloaded (--require) into the process that runs the tests. Starts V8's precise (block)
// coverage in-process through the inspector, and when the process exits writes the coverage of
// every file under src/ as JSON to file descriptor 3, a pipe the parent opened. Nothing is
// written to disk.

const fs = require('node:fs');
const inspector = require('node:inspector');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SRC_URL = pathToFileURL(path.resolve(__dirname, '..', '..', 'src')).href + '/';

const session = new inspector.Session();
session.connect();
session.post('Profiler.enable');
session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });

process.on('exit', () => {
  let coverage;
  // An in-process inspector session answers synchronously, so this is safe in an exit handler.
  session.post('Profiler.takePreciseCoverage', (err, result) => {
    if (err) throw err;
    coverage = result.result.filter((script) => script.url.startsWith(SRC_URL));
  });
  fs.writeSync(3, JSON.stringify(coverage));
});
