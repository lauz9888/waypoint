'use strict';

/**
 * Shell command inspection: whether a Bash command looks file-changing, and which project paths it
 * names that the agent's scope doesn't cover. The hook can't see what such a command would
 * change, so it judges by the words: a path, a glob (standing for its directory), or — for a
 * command that acts on whole directories — a bare directory name.
 */

const { relative, isDirectory } = require('./paths');

// Bash that may change files. Restoring committed content (`git checkout -- <file>`, or from HEAD)
// is allowed: it can only put an expectation back. Checking out from any other ref isn't.
const CHANGING = new RegExp([
  String.raw`\bsed\s+(-\w*i|--in-place)`, String.raw`\bperl\b`, String.raw`\bruby\b`, String.raw`\b[gm]?awk\b.*\s-i\s*inplace`,
  String.raw`\b(tee|mv|cp|rm|rmdir|ln|truncate|patch|dd|install|rsync|unlink)\b`,
  String.raw`\bnode\s+(-e|--eval|-p|--print)\b`, String.raw`\bpython3?\b`,
  String.raw`\bgit\s+(apply|am|stash|cherry-pick|revert|merge|rebase|mv|rm|clean)\b`,
  String.raw`\bgit\s+checkout\s+(?!--\s|HEAD\s+--\s)\S`, String.raw`\bgit\s+restore\b.*--source(?![= ]HEAD\b)`,
  String.raw`\bfind\b.*\s-(delete|exec|execdir)\b`, String.raw`\s--(write|fix)\b`,
  String.raw`(^|[^0-9&>])>{1,2}\s*(?!&)\S`,
].join('|'));
// Commands that act on a whole directory: for these a bare directory name (`rm -rf tests`) counts.
const DIRECTORY_VERBS = /\b(rm|rmdir|mv|cp|ln|rsync|find|git\s+(rm|mv|clean|checkout|restore))\b/;

/**
 * For a file-changing command, the words in it that may name something outside the agent's scope,
 * each `{ raw, rel, dirRel, dir, glob }`: `rel` the word as a project-relative path (null outside
 * the project), `dir` whether it stands for a directory (`dirRel`), `glob` whether it was one.
 * Null for a command that doesn't look file-changing. `inScope`/`dirInScope` are checker()'s.
 */
function changedTargets(projectDir, command, { inScope, dirInScope }) {
  if (!CHANGING.test(command)) return null;
  const dirVerb = DIRECTORY_VERBS.test(command);
  const words = command.split(/[\s"'`;|&()<>=]+/).filter(Boolean);
  return words
    // A script name after a package manager (`npm test`, `npm run test:e2e`) isn't a path.
    .filter((w, i) => !/^(npm|yarn|pnpm|bun|run)$/.test(words[i - 1] || ''))
    .map((raw) => {
      const strip = (p) => p.replace(/(.)\/+$/, '$1');
      const rel = relative(projectDir, strip(raw));
      // A glob stands for files in its directory: check that directory too.
      const glob = /[*?[]/.test(raw);
      const literal = glob ? raw.slice(0, Math.max(0, raw.slice(0, raw.search(/[*?[]/)).lastIndexOf('/'))) : raw;
      const dirRel = glob ? relative(projectDir, strip(literal) || '.') : rel;
      // A bare word counts as a directory only for a command that acts on directories (so
      // `npm test | tee out.log` isn't read as touching test/), or when it's written as a path.
      const pathLike = glob || /[/\\]/.test(raw) || raw === '.' || raw === '..';
      const dir = dirRel != null && (dirVerb || pathLike) && isDirectory(projectDir, dirRel);
      const allowed = dir ? dirInScope(dirRel) || (glob && inScope(rel)) : inScope(rel);
      return { raw, rel, dirRel, dir, glob, allowed };
    })
    .filter((t) => !t.allowed);
}

module.exports = { CHANGING, DIRECTORY_VERBS, changedTargets };
