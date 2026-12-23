'use strict';

/**
 * Filesystem resolution for the test-protection hook: which project a hook input is about, paths
 * relative to it, globs, and walking it.
 *
 * Paths are resolved through symbolic links, and path patterns match case-insensitively, so an
 * alias of a test file is still a test file.
 */

const fs = require('fs');
const path = require('path');

// Directories never walked for test files: too big, and not the project's own tests.
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const WALK_LIMIT = 50000;

/** A glob (`**`, `*`, `?`) as an anchored, case-insensitive regex over a /-separated relative path. */
function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}

const posix = (p) => p.replace(/\\/g, '/');

/** The real path: symbolic links resolved, as far as the path exists, then the rest appended. */
function realish(abs) {
  let head = abs;
  const rest = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(head), ...rest); } catch { /* doesn't exist (yet) */ }
    const parent = path.dirname(head);
    if (parent === head) return abs;
    rest.unshift(path.basename(head));
    head = parent;
  }
}

/** The path relative to the project, /-separated ('' for the project itself), or null if outside it. */
function relative(projectDir, p) {
  const root = realish(path.resolve(projectDir));
  const rel = posix(path.relative(root, realish(path.resolve(projectDir, p))));
  if (rel === '') return '';
  return !rel.startsWith('../') && rel !== '..' && !path.isAbsolute(rel) ? rel : null;
}

/** A file's text, or null if it can't be read. */
const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };

/**
 * Every file under `relDir` (project-relative, '' for the project), skipping SKIP_DIRS and
 * symbolic links. Stops early when `stop(rel)` is true; returns null past WALK_LIMIT entries.
 */
function walk(projectDir, relDir, stop = () => false) {
  const out = [];
  let seen = 0;
  const queue = [relDir];
  while (queue.length) {
    const d = queue.shift();
    let entries;
    try { entries = fs.readdirSync(path.join(projectDir, d), { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (++seen > WALK_LIMIT) return null;
      const rel = d ? `${d}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) queue.push(rel); } else if (e.isFile()) {
        out.push(rel);
        if (stop(rel)) return out;
      }
    }
  }
  return out;
}

function isDirectory(projectDir, rel) {
  try { return fs.statSync(path.join(projectDir, rel)).isDirectory(); } catch { return false; }
}

/** The project a hook input is about: CLAUDE_PROJECT_DIR, else the input's cwd, else ours. */
const projectOf = (input, env) => env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

module.exports = { SKIP_DIRS, WALK_LIMIT, globToRegex, posix, realish, relative, read, walk, isDirectory, projectOf };
