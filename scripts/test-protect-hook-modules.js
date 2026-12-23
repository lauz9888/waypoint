#!/usr/bin/env node
'use strict';

/**
 * Unit tests for the test-protection hook's modules (plugins/waypoint/hooks/lib/), each on its
 * own: globs and path resolution, the git queries, test-file and run-record classification, run
 * identity, declaration parsing, agent scopes, Bash command inspection, snapshots and the
 * integrity log. test-protect-tests-hook.js tests the hook as a whole, through decide() and as a
 * process; this one pins down the pieces it's built from.
 *
 * Usage: node scripts/test-protect-hook-modules.js   (exit 1 on any mismatch)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const LIB = path.join(__dirname, '..', 'plugins', 'waypoint', 'hooks', 'lib');
const paths = require(path.join(LIB, 'paths'));
const git = require(path.join(LIB, 'git'));
const files = require(path.join(LIB, 'files'));
const runs = require(path.join(LIB, 'runs'));
const declarations = require(path.join(LIB, 'declarations'));
const agents = require(path.join(LIB, 'agents'));
const shell = require(path.join(LIB, 'shell'));
const boundary = require(path.join(LIB, 'boundary'));
const integrity = require(path.join(LIB, 'integrity'));

const BRANCH = 'feature/x';
const write = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};
const runGit = (root, ...args) => spawnSync('git',
  ['-c', 'user.name=Waypoint hook test', '-c', 'user.email=hook-test@example.invalid', ...args], { cwd: root, encoding: 'utf8' });
const blobHash = (text) => require('crypto').createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');

/** A temporary directory with `layout` written into it; a git repo on BRANCH with one commit if `repo`. */
function tmp(roots, layout = {}, repo = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-hook-lib-'));
  roots.push(root);
  for (const [rel, text] of Object.entries(layout)) write(root, rel, text);
  if (repo) {
    runGit(root, 'init', '-q', '-b', BRANCH);
    runGit(root, 'add', '-A');
    runGit(root, 'commit', '-q', '-m', 'base');
  }
  return root;
}

function testModules() {
  const errors = [];
  const roots = [];
  const eq = (what, actual, expected) => {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    if (a !== e) errors.push(`${what}: expected ${e}, got ${a}`);
  };
  try {
    // paths.js
    const g = (glob, p) => paths.globToRegex(glob).test(p);
    eq('glob **/ matches no directory', g('**/*.test.js', 'a.test.js'), true);
    eq('glob **/ matches nested', g('**/*.test.js', 'src/a/b.test.js'), true);
    eq('glob * stops at /', g('reports/*.md', 'reports/m/x.md'), false);
    eq('glob ? is one character', [g('a?c', 'abc'), g('a?c', 'a/c')], [true, false]);
    eq('glob is case-insensitive', g('tests/**', 'Tests/a.js'), true);
    eq('glob escapes .', g('a.md', 'aXmd'), false);
    const proj = tmp(roots, { 'src/a.js': '', 'node_modules/x/y.test.js': '', 'tests/t.test.js': '' });
    eq('relative: inside', paths.relative(proj, 'src/a.js'), 'src/a.js');
    eq('relative: the project itself', paths.relative(proj, '.'), '');
    eq('relative: a file not yet created', paths.relative(proj, 'new/dir/f.js'), 'new/dir/f.js');
    eq('relative: outside', paths.relative(proj, '../elsewhere.js'), null);
    eq('relative: backslashes become /', paths.relative(proj, 'src\\a.js'), 'src/a.js');
    eq('walk skips node_modules', (paths.walk(proj, '') || []).sort(), ['src/a.js', 'tests/t.test.js']);
    eq('walk stops early', paths.walk(proj, '', () => true).length, 1);
    eq('walk of a missing directory', paths.walk(proj, 'nope'), []);
    eq('isDirectory', [paths.isDirectory(proj, 'src'), paths.isDirectory(proj, 'src/a.js'), paths.isDirectory(proj, 'nope')], [true, false, false]);
    eq('read of a missing file', paths.read(path.join(proj, 'nope')), null);
    eq('projectOf prefers CLAUDE_PROJECT_DIR', paths.projectOf({ cwd: 'b' }, { CLAUDE_PROJECT_DIR: 'a' }), 'a');
    eq('projectOf falls back to cwd', paths.projectOf({ cwd: 'b' }, {}), 'b');

    // git.js, outside a repository
    eq('git outside a repo: branch', git.currentBranch(proj), null);
    eq('git outside a repo: head', git.headCommit(proj), null);
    eq('git: blob ids of no files', git.blobIds(proj, []), {});
    eq('git outside a repo: changed', git.gitChanged(proj), []);
    eq('git: no commits to compare', git.committedChanges(proj, null, null), []);
    eq('git: blobAt with no commit', git.blobAt(proj, null, 'src/a.js'), 'deleted');
    eq('git: short', [git.short('abcdef1234'), git.short(null)], ['abcdef1', null]);

    // git.js, in a repository
    const repo = tmp(roots, { 'a.txt': 'one\n', 'b.txt': 'two\n' }, true);
    const base = git.headCommit(repo);
    eq('git: branch', git.currentBranch(repo), BRANCH);
    eq('git: head is a full lower-case sha', /^[0-9a-f]{40}$/.test(base || ''), true);
    eq('git: blobAt an existing file', git.blobAt(repo, base, 'a.txt'), blobHash('one\n'));
    eq('git: blobAt a missing file', git.blobAt(repo, base, 'zzz.txt'), 'deleted');
    eq('git: blobIds', git.blobIds(repo, ['a.txt']), { 'a.txt': blobHash('one\n') });
    eq('git: blobHashes has the raw blob hash', git.blobHashes(repo, path.join(repo, 'a.txt')).has(blobHash('one\n')), true);
    eq('git: committedChanges from the empty tree', git.committedChanges(repo, null, base).sort(), ['a.txt', 'b.txt']);
    eq('git: committedChanges of an unknown commit', git.committedChanges(repo, 'f'.repeat(40), base), null);
    write(repo, 'a.txt', 'changed\n');
    runGit(repo, 'mv', 'b.txt', 'c.txt');
    write(repo, 'new.txt', 'untracked\n');
    eq('git: gitChanged lists changed, renamed (both sides) and untracked', git.gitChanged(repo).sort(), ['a.txt', 'b.txt', 'c.txt', 'new.txt']);
    runGit(repo, 'add', '-A');
    runGit(repo, 'commit', '-q', '-m', 'second');
    eq('git: committedChanges between commits', git.committedChanges(repo, base, git.headCommit(repo)).sort(), ['a.txt', 'b.txt', 'c.txt', 'new.txt']);
    eq('git: committedChanges of the same commit', git.committedChanges(repo, base, base), []);

    // files.js
    const defaults = files.testPatterns(proj);
    eq('testPatterns: the defaults without a config', defaults.length, files.DEFAULT_TEST_FILES.length);
    const configured = tmp(roots, { '.waypoint/config.json': JSON.stringify({ testFiles: ['checks/**'] }) });
    eq('testPatterns: the config\'s testFiles', files.testPatterns(configured).map((re) => re.test('checks/a.js')), [true]);
    const badConfig = tmp(roots, { '.waypoint/config.json': JSON.stringify({ testFiles: [42] }) });
    eq('testPatterns: an invalid testFiles falls back', files.testPatterns(badConfig).length, files.DEFAULT_TEST_FILES.length);
    const recs = tmp(roots, { '.workflow/run/requirements.md': 'x', '.workflow/norun/state.md': 'x' });
    const pr = (rel, d) => files.protectedRecord(recs, rel, d);
    eq('protectedRecord: config, state, the .workflow dir', [pr('.waypoint/config.json'), pr('.workflow/run/state.md'), pr('.workflow')], [true, true, true]);
    eq('protectedRecord: not a source file or the project', [pr('src/a.js'), pr(''), pr(null)], [false, false, false]);
    eq('protectedRecord: test-changes.md of a run, for an agent that declares', pr('.workflow/run/test-changes.md', true), false);
    eq('protectedRecord: test-changes.md of a run, for one that doesn\'t', pr('.workflow/run/test-changes.md', false), true);
    eq('protectedRecord: test-changes.md of a run with no requirements', pr('.workflow/norun/test-changes.md', true), true);
    eq('protectedRecord: case-insensitive', pr('.WAYPOINT/Config.json'), true);
    eq('holdsRecord', ['', '.workflow', '.Waypoint', 'src'].map(files.holdsRecord), [true, true, true, false]);
    const isTest = (rel) => defaults.some((re) => re.test(rel));
    eq('holdsTest', [files.holdsTest(proj, 'tests', isTest), files.holdsTest(proj, 'src', isTest)], [true, false]);
    eq('DECLARATIONS_FILE', [files.DECLARATIONS_FILE.test('.workflow/r/test-changes.md'), files.DECLARATIONS_FILE.test('.workflow/.baselines/test-changes.md')], [true, false]);

    // runs.js
    eq('recordedBranch: plain', runs.recordedBranch('branch: feature/x\n'), 'feature/x');
    eq('recordedBranch: a markdown list item', runs.recordedBranch('- `branch`: `feature/x`\n'), 'feature/x');
    eq('recordedBranch: not branch-coverage-percent', runs.recordedBranch('branch-coverage-percent: 80\n'), null);
    eq('finished', ['status: complete', 'status: delivered-pending-actions', 'status: in-progress'].map(runs.finished), [true, true, false]);
    const REQS = '- **REQ-001:** x\n';
    const approved = `status: in-progress\nbranch: ${BRANCH}\nrequirements-approved-hash: ${blobHash(REQS)}\n`;
    const wf = tmp(roots, {
      '.workflow/mine/state.md': approved, '.workflow/mine/requirements.md': REQS,
      '.workflow/other/state.md': 'status: in-progress\nbranch: feature/y\n', '.workflow/other/requirements.md': REQS,
      '.workflow/unbranched/state.md': 'status: in-progress\n',
      '.workflow/done/state.md': `status: complete\nbranch: ${BRANCH}\n`,
      '.workflow/.baselines/x.json': '{}',
    }, true);
    eq('runDirs skips dot directories', runs.runDirs(wf).map((d) => path.basename(d)).sort(), ['done', 'mine', 'other', 'unbranched']);
    eq('activeRuns: the open run for the branch', runs.activeRuns(wf, BRANCH), ['mine']);
    eq('activeRuns: else the open runs with no branch', runs.activeRuns(wf, 'feature/none'), ['unbranched']);
    const problem = (slug, branch = BRANCH) => runs.runProblem(wf, path.join(wf, '.workflow', slug), branch);
    eq('runProblem: the active, approved run', problem('mine'), null);
    eq('runProblem: no requirements', problem('unbranched'), 'has no requirements.md');
    eq('runProblem: never approved', /never approved/.test(problem('other', 'feature/y')), true);
    eq('runProblem: another branch', /is the run for branch feature\/x, not the checked-out feature\/y/.test(problem('mine', 'feature/y')), true);
    eq('slugHint: the run for the checked-out branch', runs.slugHint(wf), 'mine');

    // declarations.js
    const parse = (line) => { const m = line.match(declarations.DECLARATION); return m && [m[1], m[2], m[3], m[4] || null]; };
    eq('DECLARATION: em dashes and a commit', parse('- tests/a.test.js — REQ-001 — expects 85, should be 90 — @abc1234'),
      ['tests/a.test.js', 'REQ-001', 'expects 85, should be 90', 'abc1234']);
    eq('DECLARATION: backticks, --, mechanical, no commit', parse('* `tests/a.test.js` -- mechanical -- renamed the import only'),
      ['tests/a.test.js', 'mechanical', 'renamed the import only', null]);
    eq('DECLARATION: a reason under ten characters', parse('- tests/a.test.js — REQ-001 — short'), null);
    eq('DECLARATION: not a list item', parse('tests/a.test.js — REQ-001 — expects 85, should be 90'), null);
    const head = git.headCommit(wf);
    const declare = (text) => write(wf, '.workflow/mine/test-changes.md', text);
    declare(`- tests/a.test.js — REQ-001 — expects 85, should be 90 — @${git.short(head)}\n`);
    eq('declared: at HEAD', declarations.declared(wf, 'tests/a.test.js'), true);
    eq('declared: another file', declarations.declared(wf, 'tests/b.test.js'), false);
    eq('declared: path case and ./ ignored', declarations.declared(wf, 'Tests/A.test.js'), true);
    declare('- tests/a.test.js — REQ-001 — expects 85, should be 90 — @0000000\n');
    const why = { runs: [], lines: [] };
    eq('declared: a stale commit', declarations.declared(wf, 'tests/a.test.js', why), false);
    eq('declared: says why the line is stale', /names commit 0000000, but HEAD is now/.test(why.lines[0] || ''), true);
    declare(`- tests/a.test.js — REQ-009 — expects 85, should be 90 — @${git.short(head)}\n`);
    eq('declared: a REQ the requirements don\'t have', declarations.declared(wf, 'tests/a.test.js'), false);
    const whyRun = { runs: [], lines: [] };
    eq('declared: on another branch', declarations.declared(wf, 'tests/a.test.js', whyRun, 'feature/y', head), false);
    eq('declared: says why the run was passed over', /\.workflow\/mine is the run for branch/.test(whyRun.runs[0] || ''), true);

    // agents.js
    eq('agentOf: waypoint:bug-fixer', agents.agentOf({ agent_type: 'waypoint:bug-fixer' }), { name: 'bug-fixer', scope: agents.SCOPES['bug-fixer'], known: true });
    eq('agentOf: a bare Waypoint name', (agents.agentOf({ agent_type: 'implementer' }) || {}).name, 'implementer');
    eq('agentOf: a bare unknown name', agents.agentOf({ agent_type: 'general-purpose' }), null);
    eq('agentOf: another plugin\'s agent of the same name', agents.agentOf({ agent_type: 'other:bug-fixer' }), null);
    eq('agentOf: the main thread', agents.agentOf({}), null);
    eq('agentOf: a waypoint: agent with no scope', agents.agentOf({ agent_type: 'waypoint:new-agent' }), { name: 'new-agent', scope: {}, known: false });
    eq('DECLARING', agents.DECLARING.slice().sort(), ['bug-fixer', 'implementer', 'qa-reviewer']);
    eq('describeScope: no scope', /no write scope/.test(agents.describeScope({ scope: {}, known: false })), true);
    eq('describeScope: nothing', /changes no file/.test(agents.describeScope({ scope: {}, known: true })), true);
    eq('describeScope: paths and run files', agents.describeScope(agents.agentOf({ agent_type: 'waypoint:solution-designer' })),
      "docs/adr/**, its run's .workflow/<slug>/design.md (and no test file)");
    const docs = agents.checker(wf, agents.agentOf({ agent_type: 'waypoint:docs-updater' }));
    eq('checker: docs-updater may write docs and READMEs', [docs.inScope('docs/a.md'), docs.inScope('src/README.md')], [true, true]);
    eq('checker: but not source or a test through its globs', [docs.inScope('src/a.js'), docs.inScope('docs/a.test.js')], [false, false]);
    eq('checker: dirInScope from a <dir>/** path', [docs.dirInScope('docs'), docs.dirInScope('docs/sub'), docs.dirInScope('src')], [true, true, false]);
    const analyst = agents.checker(wf, agents.agentOf({ agent_type: 'waypoint:requirements-analyst' }));
    eq('checker: a run file only in the active run', [analyst.inScope('.workflow/mine/requirements.md'), analyst.inScope('.workflow/other/requirements.md')], [true, false]);
    const fixer = agents.checker(wf, agents.agentOf({ agent_type: 'waypoint:bug-fixer' }));
    eq('checker: isRecord follows declares', [fixer.isRecord('.workflow/mine/test-changes.md'), analyst.isRecord('.workflow/mine/test-changes.md')], [false, true]);
    eq('checker: isTest', [fixer.isTest('tests/a.test.js'), fixer.isTest(''), fixer.isTest(null)], [true, false, false]);

    // shell.js
    const changing = (c) => shell.CHANGING.test(c);
    eq('CHANGING: file-changing commands', ['sed -i s/a/b/ f', 'rm f', 'echo x > f', 'git checkout main -- f', 'node -e "1"', 'prettier --write .'].map(changing), [true, true, true, true, true, true]);
    eq('CHANGING: read-only and restoring commands', ['cat f', 'npm test 2>&1', 'git checkout -- f', 'git checkout HEAD -- f', 'git restore f', 'ls >&2'].map(changing), [false, false, false, false, false, false]);
    eq('DIRECTORY_VERBS', ['rm -rf tests', 'tee out', 'git clean -fd'].map((c) => shell.DIRECTORY_VERBS.test(c)), [true, false, true]);
    const none = { inScope: () => false, dirInScope: () => false };
    eq('changedTargets: not file-changing', shell.changedTargets(proj, 'cat tests/t.test.js', none), null);
    const rels = (c, s = none) => shell.changedTargets(proj, c, s).map((t) => [t.rel, t.dir]);
    eq('changedTargets: a bare directory for a directory verb', rels('rm -rf tests'), [['rm', false], ['-rf', false], ['tests', true]]);
    eq('changedTargets: a bare word is no directory otherwise', rels('npm test | tee tests'), [['npm', false], ['tee', false], ['tests', false]]);
    eq('changedTargets: a glob stands for its directory', shell.changedTargets(proj, 'rm src/*.js', none).filter((t) => t.glob).map((t) => [t.dirRel, t.dir]), [['src', true]]);
    eq('changedTargets: drops what the scope allows', rels('rm src/a.js', { inScope: (r) => r === 'src/a.js', dirInScope: () => false }), [['rm', false]]);

    // boundary.js
    eq('hookOwned', ['.workflow/.baselines/a.json', '.workflow/.integrity.jsonl', '.workflow/r/state.md'].map(boundary.hookOwned), [true, true, false]);
    eq('baselineFile sanitizes the agent id', path.basename(boundary.baselineFile(proj, 'a/b:c')), 'a_b_c.json');
    const snap = boundary.snapshot(wf);
    eq('snapshot: a run record', [snap['.workflow/mine/state.md'].record, snap['.workflow/mine/state.md'].test], [true, false]);
    eq('snapshot: a declarations file', snap['.workflow/mine/test-changes.md'].declarations, true);
    eq('snapshot: skips the hook\'s own files', snap['.workflow/.baselines/x.json'], undefined);
    write(wf, 'src/new.js', 'x');
    eq('snapshot: an untracked file git reports', Boolean(boundary.snapshot(wf)['src/new.js']), true);

    // integrity.js
    integrity.recordIntegrity(wf, { agent_type: 'waypoint:bug-fixer', agent_id: 'a1' },
      { result: 'verified', problems: [], blocked: ['p fixed'], reason: null, startedHead: head, stoppedHead: head, startedAt: 't' });
    const entry = JSON.parse(fs.readFileSync(path.join(wf, integrity.INTEGRITY_LOG), 'utf8').trim().split('\n').pop());
    eq('recordIntegrity: the entry', [entry.version, entry.agentId, entry.runs, entry.result, entry.corrected], [1, 'a1', ['mine'], 'verified', ['p fixed']]);
  } catch (e) {
    errors.push(`threw: ${e.stack}`);
  } finally {
    for (const r of roots) fs.rmSync(r, { recursive: true, force: true });
  }
  return errors;
}

if (require.main === module) {
  const errors = testModules();
  for (const e of errors) console.error(`  ✗ ${e}`);
  console.log(errors.length ? `${errors.length} problem(s)` : 'test-protection hook modules OK');
  process.exit(errors.length ? 1 : 0);
}

module.exports = { testModules };
