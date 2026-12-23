'use strict';

/**
 * The git queries the test-protection hook makes: the branch and commit checked out, blob ids of
 * files on disk and at a commit, what differs between two commits, and what the working tree has
 * changed. Each returns an empty or null answer outside a git repository rather than throwing.
 */

const crypto = require('crypto');
const fs = require('fs');
const { spawnSync } = require('child_process');
const { posix } = require('./paths');

/** `git hash-object` of a file, plus the raw blob hash, since autocrlf can make them differ. */
function blobHashes(projectDir, file) {
  const hashes = new Set();
  const buf = fs.readFileSync(file);
  hashes.add(crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex'));
  const git = spawnSync('git', ['hash-object', '--', file], { cwd: projectDir, encoding: 'utf8' });
  if (git.status === 0 && git.stdout.trim()) hashes.add(git.stdout.trim().toLowerCase());
  return hashes;
}

/** The checked-out branch, or null (not a git repo, or a detached HEAD). */
function currentBranch(projectDir) {
  // symbolic-ref, not rev-parse: it also names a branch with no commits yet, and fails when detached.
  const git = spawnSync('git', ['symbolic-ref', '--quiet', '--short', 'HEAD'], { cwd: projectDir, encoding: 'utf8' });
  return (git.status === 0 && git.stdout.trim()) || null;
}

/** The commit checked out (full sha, lower case), or null (not a git repo, or no commit yet). */
function headCommit(projectDir) {
  const git = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: projectDir, encoding: 'utf8' });
  return (git.status === 0 && git.stdout.trim().toLowerCase()) || null;
}

/** A commit's abbreviated sha for a message, or null. */
const short = (sha) => (sha ? sha.slice(0, 7) : null);

/** The blob id of `rel` at `commit`, or 'deleted' if the commit has no such file (or there's no commit). */
function blobAt(projectDir, commit, rel) {
  if (!commit) return 'deleted';
  const git = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${commit}:./${rel}`], { cwd: projectDir, encoding: 'utf8' });
  return (git.status === 0 && git.stdout.trim().toLowerCase()) || 'deleted';
}

/**
 * The files (project-relative) that differ between two commits, or null if git can't say (a
 * commit no longer exists, say). `from` null is the empty tree: a repository with no commit yet.
 */
function committedChanges(projectDir, from, to) {
  if (!to || from === to) return [];
  let base = from;
  if (!base) {
    const empty = spawnSync('git', ['hash-object', '-t', 'tree', '--stdin'], { cwd: projectDir, input: '', encoding: 'utf8' });
    if (empty.status !== 0) return null;
    base = empty.stdout.trim();
  }
  const git = spawnSync('git', ['diff', '--name-only', '-z', '--no-renames', '--relative', base, to], { cwd: projectDir, encoding: 'utf8' });
  if (git.status !== 0) return null;
  return git.stdout.split('\0').filter(Boolean).map(posix);
}

/** Git blob ids (clean filters applied, as committed) for existing files, by path; {} if git can't hash them. */
function blobIds(projectDir, rels) {
  if (!rels.length) return {};
  const git = spawnSync('git', ['hash-object', '--stdin-paths'], { cwd: projectDir, input: `${rels.join('\n')}\n`, encoding: 'utf8' });
  if (git.status !== 0) return {};
  const ids = git.stdout.trim().split(/\r?\n/);
  if (ids.length !== rels.length) return {};
  return Object.fromEntries(rels.map((r, i) => [r, ids[i].toLowerCase()]));
}

/** The paths git reports as changed, staged, deleted or untracked (not ignored), or [] outside git. */
function gitChanged(projectDir) {
  const git = spawnSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd: projectDir, encoding: 'utf8' });
  if (git.status !== 0) return [];
  // Porcelain paths are relative to the repository root: keep the project's, relative to it.
  const prefix = (spawnSync('git', ['rev-parse', '--show-prefix'], { cwd: projectDir, encoding: 'utf8' }).stdout || '').trim();
  const out = [];
  const parts = git.stdout.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (entry.length < 4) continue;
    out.push(entry.slice(3));
    if (/^[RC]/.test(entry)) out.push(parts[++i]); // a rename's or copy's source follows
  }
  return out.filter((p) => p && p.startsWith(prefix)).map((p) => posix(p.slice(prefix.length)));
}

module.exports = { blobHashes, currentBranch, headCommit, short, blobAt, committedChanges, blobIds, gitChanged };
