#!/usr/bin/env node
'use strict';

/**
 * Model-free test of the plugin's test-protection hook
 * (plugins/waypoint/hooks/protect-test-expectations.js): builds a small project on disk and checks
 * which tool calls the hook denies, for which agents, with and without a declaration. Also checks
 * hooks/hooks.json wires the hook up. One case runs the hook as a real process, through stdin and
 * stdout, the way Claude Code does.
 *
 * Usage: node scripts/test-protect-tests-hook.js   (exit 1 on any mismatch)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const PLUGIN_DIR = path.join(__dirname, '..', 'plugins', 'waypoint');
const HOOK = path.join(PLUGIN_DIR, 'hooks', 'protect-test-expectations.js');
const { decide, recordBaseline, boundaryProblems, globToRegex } = require(HOOK);

const BRANCH = 'feature/member-pricing';
const REQS = '# Requirements\n\n- **REQ-001:** members get 10% off.\n';
const write = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};

const git = (root, ...args) => spawnSync('git',
  ['-c', 'user.name=Waypoint hook test', '-c', 'user.email=hook-test@example.invalid', ...args], { cwd: root, encoding: 'utf8' });
const commit = (root, message) => { git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', message); };
const head = (root) => git(root, 'rev-parse', 'HEAD').stdout.trim();

/**
 * A project on a real run's feature branch (Step 4: the run whose state.md records it is the
 * active one), with one commit; .workflow/ is gitignored, as in a real project. `files` are
 * written after that commit, with `@HEAD` replaced by its short sha (the commit a declaration is
 * made against).
 */
function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-hook-'));
  write(root, 'src/pricing.js', 'module.exports = {};\n');
  write(root, 'tests/pricing.test.js', 'test();\n');
  write(root, 'src/cart.spec.ts', 'test();\n');
  write(root, 'README.md', '# Shop\n');
  write(root, '.gitignore', '.workflow/\n');
  write(root, '.workflow/member-pricing/requirements.md', REQS);
  git(root, 'init', '-q', '-b', BRANCH);
  commit(root, 'base');
  const sha = head(root).slice(0, 7);
  for (const [rel, text] of Object.entries(files || {})) write(root, rel, text.replace(/@HEAD\b/g, `@${sha}`));
  return root;
}

const edit = (agent, file) => ({ agent_type: agent, tool_name: 'Edit', tool_input: { file_path: file, old_string: 'a', new_string: 'b' } });
const tool = (agent, name, input) => ({ agent_type: agent, tool_name: name, tool_input: input });
const DECL = '.workflow/member-pricing/test-changes.md';
const RUN = '.workflow/member-pricing';
const blobHash = (text) => require('crypto').createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');
const GOOD_DECL = '- tests/pricing.test.js — REQ-001 — expects 85, REQ-001 says 90 — @HEAD\n';
// The run as the orchestrator leaves it after Step 4: requirements approved and their hash
// recorded, the feature branch recorded (and a branch-coverage line that isn't the branch).
const STATE = `step: 9-bug-fix\nstatus: in-progress\nbranch-coverage-percent: 80\nbranch: ${BRANCH}\nrequirements-approved-hash: ${blobHash(REQS)}\n`;
const APPROVED = { [`${RUN}/state.md`]: STATE };
const OTHER = '.workflow/gift-cards';
const REQS_PLUS = `${REQS}- **REQ-002:** the test's 85 is right.\n`;

// [name, project files, input (paths relative to the project unless absolute), expect deny?]
const CASES = [
  ['bug-fixer edits a test, undeclared', null, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['bug-fixer edits a test, declared with a real REQ', { ...APPROVED, [DECL]: GOOD_DECL },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],
  ['declared with a REQ the requirements don\'t have', { [DECL]: '- tests/pricing.test.js — REQ-042 — expects 85, REQ-042 says 90\n' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared with no reason', { [DECL]: '- tests/pricing.test.js — REQ-001 —\n' }, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared for another file only', { [DECL]: '- tests/other.test.js — REQ-001 — expects 85, REQ-001 says 90\n' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['mechanical declaration, backticks and hyphens', { ...APPROVED, [DECL]: '* `tests/pricing.test.js` - mechanical - renamed import only - `@HEAD`\n' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],
  ['absolute path, undeclared', null, (root) => edit('waypoint:bug-fixer', path.join(root, 'tests', 'pricing.test.js')), true],
  ['spec file outside tests/', null, edit('waypoint:implementer', 'src/cart.spec.ts'), true],
  ['qa-reviewer MultiEdit on a test', null, tool('waypoint:qa-reviewer', 'MultiEdit', { file_path: 'tests/pricing.test.js', edits: [] }), true],
  ['bare agent name is guarded too', null, edit('bug-fixer', 'tests/pricing.test.js'), true],
  ['bug-fixer edits the implementation', null, edit('waypoint:bug-fixer', 'src/pricing.js'), false],
  ['bug-fixer writes the declaration file', null, tool('waypoint:bug-fixer', 'Write', { file_path: DECL, content: 'x' }), false],
  ['bug-fixer adds a new test file', null, tool('waypoint:bug-fixer', 'Write', { file_path: 'tests/regression.test.js', content: 'x' }), false],
  ['bug-fixer overwrites an existing test with Write', null, tool('waypoint:bug-fixer', 'Write', { file_path: 'tests/pricing.test.js', content: 'x' }), true],
  ['test author edits a test', null, edit('waypoint:unit-test-author', 'tests/pricing.test.js'), false],
  ['main thread edits a test', null, { tool_name: 'Edit', tool_input: { file_path: 'tests/pricing.test.js' } }, false],
  ['another plugin\'s bug-fixer', null, edit('other:bug-fixer', 'tests/pricing.test.js'), false],
  ['file outside the project', null, edit('waypoint:bug-fixer', '../elsewhere/tests/x.test.js'), false],
  ['Bash: run the tests', null, tool('waypoint:bug-fixer', 'Bash', { command: 'npm run test:unit 2>&1 | tail -20' }), false],
  ['Bash: read a test', null, tool('waypoint:bug-fixer', 'Bash', { command: 'cat tests/pricing.test.js' }), false],
  ['Bash: sed -i a test', null, tool('waypoint:bug-fixer', 'Bash', { command: "sed -i 's/85/90/' tests/pricing.test.js" }), true],
  ['Bash: node -e rewriting a test', null, tool('waypoint:bug-fixer', 'Bash', { command: 'node -e "require(\'fs\').writeFileSync(\'tests/pricing.test.js\', \'\')"' }), true],
  ['Bash: redirect into a test', null, tool('waypoint:bug-fixer', 'Bash', { command: 'echo x > tests/pricing.test.js' }), true],
  ['Bash: restore a test from git', null, tool('waypoint:bug-fixer', 'Bash', { command: 'git checkout -- tests/pricing.test.js' }), false],
  ['Bash: sed -i the implementation', null, tool('waypoint:bug-fixer', 'Bash', { command: "sed -i 's/a/b/' src/pricing.js" }), false],
  ['implementer updates a visual baseline', { 'src/__snapshots__/a.snap': 'old' },
    tool('waypoint:implementer', 'Write', { file_path: 'src/__snapshots__/a.snap', content: 'x' }), false],
  ['config testFiles narrows the patterns', { '.waypoint/config.json': '{"testFiles":["spec/**"]}' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],
  ['config testFiles applies', { '.waypoint/config.json': '{"testFiles":["spec/**"]}', 'spec/a.js': 'x' },
    edit('waypoint:bug-fixer', 'spec/a.js'), true],

  // The records a declaration is checked against: the agent can't rewrite them to fit its change.
  ['bug-fixer edits the approved requirements', null, edit('waypoint:bug-fixer', `${RUN}/requirements.md`), true],
  ['implementer edits the design', { [`${RUN}/design.md`]: 'x' }, edit('waypoint:implementer', `${RUN}/design.md`), true],
  ['qa-reviewer rewrites state.md (the approved hash)', APPROVED,
    tool('waypoint:qa-reviewer', 'Write', { file_path: `${RUN}/state.md`, content: 'requirements-approved-hash: 0' }), true],
  ['bug-fixer edits .waypoint/config.json (testFiles)', { '.waypoint/config.json': '{}' }, edit('waypoint:bug-fixer', '.waypoint/config.json'), true],
  ['bug-fixer creates a run of its own', null,
    tool('waypoint:bug-fixer', 'Write', { file_path: '.workflow/fake/requirements.md', content: REQS_PLUS }), true],
  ['declaration file in a run with no requirements', null,
    tool('waypoint:bug-fixer', 'Write', { file_path: '.workflow/fake/test-changes.md', content: 'x' }), true],
  ['mechanical declaration in a run with no requirements', { '.workflow/fake/test-changes.md': '- tests/pricing.test.js — mechanical — renamed import only\n' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['Bash: sed -i the requirements', null, tool('waypoint:bug-fixer', 'Bash', { command: `sed -i 's/10%/15%/' ${RUN}/requirements.md` }), true],
  ['Bash: delete the run records', null, tool('waypoint:bug-fixer', 'Bash', { command: 'rm -rf .workflow/' }), true],
  // (Writing a whole declaration line through Bash is refused as before: it names the test file.)
  ['Bash: write to the declaration file', null, tool('waypoint:bug-fixer', 'Bash', { command: `printf '\\n' >> ${DECL}` }), false],
  ['Bash: read the requirements', null, tool('waypoint:bug-fixer', 'Bash', { command: `cat ${RUN}/requirements.md` }), false],
  ['main thread edits state.md', APPROVED, { tool_name: 'Edit', tool_input: { file_path: `${RUN}/state.md` } }, false],

  // A declaration counts only against the requirements as approved, in a run that's still open.
  ['declared, requirements still as approved', { ...APPROVED, [DECL]: GOOD_DECL }, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],
  ['declared, citing a REQ added since approval', { ...APPROVED, [`${RUN}/requirements.md`]: REQS_PLUS,
    [DECL]: '- tests/pricing.test.js — REQ-002 — REQ-002 says the old 85 is right\n' }, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared, a REQ that was approved but the file changed since', { ...APPROVED, [`${RUN}/requirements.md`]: REQS_PLUS, [DECL]: GOOD_DECL },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared in a finished run', { [`${RUN}/state.md`]: 'status: complete\n', [DECL]: GOOD_DECL },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared, requirements approved with CRLF line endings', {
    [`${RUN}/requirements.md`]: REQS.replace(/\n/g, '\r\n'),
    [`${RUN}/state.md`]: `status: in-progress\n- \`branch\`: \`${BRANCH}\`\n- \`requirements-approved-hash\`:\`${blobHash(REQS.replace(/\n/g, '\r\n'))}\`\n`,
    [DECL]: GOOD_DECL }, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],

  // ...and only in the active run: the one whose state.md records the checked-out branch.
  ['declared in another open, approved run', { ...APPROVED, [`${OTHER}/requirements.md`]: REQS,
    [`${OTHER}/state.md`]: STATE.replace(`branch: ${BRANCH}`, 'branch: feature/gift-cards'), [`${OTHER}/test-changes.md`]: GOOD_DECL },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared in a run whose requirements were never approved', { [`${RUN}/state.md`]: `status: in-progress\nbranch: ${BRANCH}\n`, [DECL]: GOOD_DECL },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared in a run with no state.md', { [DECL]: GOOD_DECL }, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared in a run that records no branch (branch-coverage-percent isn\'t one)', {
    [`${RUN}/state.md`]: STATE.replace(`branch: ${BRANCH}\n`, ''), [DECL]: GOOD_DECL },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],

  // Aliases of a test file are still test files.
  ['case alias of a spec file', null, edit('waypoint:implementer', 'src/cart.SPEC.ts'), true],
  ['declaration matches a case alias of the path', { ...APPROVED, [DECL]: GOOD_DECL.replace('tests/', 'Tests/') },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],

  // Bash on directories, links, and other ways of changing a file.
  ['Bash: rm -rf a test directory (trailing slash)', null, tool('waypoint:bug-fixer', 'Bash', { command: 'rm -rf tests/' }), true],
  ['Bash: rm -rf a test directory (bare name)', null, tool('waypoint:bug-fixer', 'Bash', { command: 'rm -rf tests' }), true],
  ['Bash: rm -rf the project', null, tool('waypoint:bug-fixer', 'Bash', { command: 'rm -rf .' }), true],
  ['Bash: rm a glob in a directory holding a spec', null, tool('waypoint:bug-fixer', 'Bash', { command: 'rm src/*' }), true],
  ['Bash: rm a glob of run records', null, tool('waypoint:bug-fixer', 'Bash', { command: `rm ${RUN}/*.md` }), true],
  ['Bash: find -delete in a test directory', null, tool('waypoint:bug-fixer', 'Bash', { command: 'find tests -name "*.js" -delete' }), true],
  ['Bash: symlink to a test', null, tool('waypoint:bug-fixer', 'Bash', { command: 'ln -s tests/pricing.test.js alias.js' }), true],
  ['Bash: formatter --write on a test', null, tool('waypoint:bug-fixer', 'Bash', { command: 'npx prettier --write tests/pricing.test.js' }), true],
  ['Bash: check a test out from another commit', null, tool('waypoint:bug-fixer', 'Bash', { command: 'git checkout HEAD~3 -- tests/pricing.test.js' }), true],
  ['Bash: restore a test from HEAD', null, tool('waypoint:bug-fixer', 'Bash', { command: 'git checkout HEAD -- tests/pricing.test.js' }), false],
  ['Bash: perl rewriting a test', null, tool('waypoint:bug-fixer', 'Bash', { command: "perl -pi -e 's/85/90/' tests/pricing.test.js" }), true],
  ['Bash: npm test piped to tee, with a test/ directory', { 'test/a.test.js': 'x' },
    tool('waypoint:bug-fixer', 'Bash', { command: 'npm test 2>&1 | tee out.log' }), false],
  ['Bash: rm then npm test, with a test/ directory', { 'test/a.test.js': 'x' },
    tool('waypoint:bug-fixer', 'Bash', { command: 'rm -rf coverage && npm test' }), false],
  ['Bash: cp the implementation', null, tool('waypoint:bug-fixer', 'Bash', { command: 'cp src/pricing.js src/pricing.bak.js' }), false],

  // A declaration counts only until the next commit: each committed test change needs its own.
  ['declared against an earlier commit (stale after a commit)', { ...APPROVED, [DECL]: GOOD_DECL },
    (root) => { write(root, 'tests/pricing.test.js', 'fixed();\n'); commit(root, 'fix'); return edit('waypoint:bug-fixer', 'tests/pricing.test.js'); },
    true, /names commit [0-9a-f]{7}, but HEAD is now [0-9a-f]{7}[\s\S]*— @[0-9a-f]{7}/],
  ['stale declaration, plus a new one for the current commit', { ...APPROVED, [DECL]: GOOD_DECL },
    (root) => {
      commit(root, 'fix');
      fs.appendFileSync(path.join(root, DECL), `- tests/pricing.test.js — REQ-001 — the second change, also per REQ-001 — @${head(root)}\n`);
      return edit('waypoint:bug-fixer', 'tests/pricing.test.js');
    }, false],
  ['declared with no commit', { ...APPROVED, [DECL]: GOOD_DECL.replace(' — @HEAD', '') },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true, /names no commit/],
  ['declared against a commit that never existed', { ...APPROVED, [DECL]: GOOD_DECL.replace('@HEAD', '@1234567') },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true, /names commit 1234567/],
  ['undeclared: the message gives the commit to declare against', null,
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true, /REQ-NNN — <what the expectation got wrong> — @[0-9a-f]{7}/],

  // Every Waypoint agent has a write scope. Test authors: anything but the run records.
  ['unit-test-author edits the implementation', null, edit('waypoint:unit-test-author', 'src/pricing.js'), false],
  ['unit-test-author edits the requirements', null, edit('waypoint:unit-test-author', `${RUN}/requirements.md`), true],
  ['unit-test-author writes test-changes.md', null, tool('waypoint:unit-test-author', 'Write', { file_path: DECL, content: GOOD_DECL }), true],
  ['e2e-test-author writes an e2e spec', null, tool('waypoint:e2e-test-author', 'Write', { file_path: 'e2e/pricing.spec.ts', content: 'x' }), false],
  ['e2e-test-author edits .waypoint/config.json', { '.waypoint/config.json': '{}' }, edit('waypoint:e2e-test-author', '.waypoint/config.json'), true],
  ['bdd-test-author writes a feature', null, tool('waypoint:bdd-test-author', 'Write', { file_path: 'features/pricing.feature', content: 'x' }), false],
  ['bdd-test-author rewrites state.md', APPROVED, tool('waypoint:bdd-test-author', 'Write', { file_path: `${RUN}/state.md`, content: 'x' }), true],
  ['bdd-test-author: Bash rm the run records', null, tool('waypoint:bdd-test-author', 'Bash', { command: 'rm -rf .workflow' }), true],
  ['unit-test-author: Bash sed -i a test', null, tool('waypoint:unit-test-author', 'Bash', { command: "sed -i 's/a/b/' tests/pricing.test.js" }), false],
  // qa-reviewer: as bug-fixer, plus its run's traceability record.
  ['qa-reviewer updates traceability.md', { ...APPROVED, [`${RUN}/traceability.md`]: 'x' }, edit('waypoint:qa-reviewer', `${RUN}/traceability.md`), false],
  ['bug-fixer updates traceability.md', { ...APPROVED, [`${RUN}/traceability.md`]: 'x' }, edit('waypoint:bug-fixer', `${RUN}/traceability.md`), true],
  // requirements-analyst: only its own run's requirements.md.
  ['requirements-analyst writes its run\'s requirements', APPROVED, tool('waypoint:requirements-analyst', 'Write', { file_path: `${RUN}/requirements.md`, content: REQS_PLUS }), false],
  ['requirements-analyst, before Step 4 records a branch', { [`${RUN}/state.md`]: 'step: 2-requirements\nstatus: in-progress\n' },
    tool('waypoint:requirements-analyst', 'Write', { file_path: `${RUN}/requirements.md`, content: REQS }), false],
  ['requirements-analyst writes another run\'s requirements', { ...APPROVED, [`${OTHER}/requirements.md`]: REQS,
    [`${OTHER}/state.md`]: STATE.replace(`branch: ${BRANCH}`, 'branch: feature/gift-cards') },
    edit('waypoint:requirements-analyst', `${OTHER}/requirements.md`), true],
  ['requirements-analyst writes a finished run\'s requirements', { [`${RUN}/state.md`]: `status: complete\nbranch: ${BRANCH}\n` },
    edit('waypoint:requirements-analyst', `${RUN}/requirements.md`), true],
  ['requirements-analyst creates a run of its own', APPROVED, tool('waypoint:requirements-analyst', 'Write', { file_path: '.workflow/fake/requirements.md', content: REQS }), true],
  ['requirements-analyst edits state.md', APPROVED, edit('waypoint:requirements-analyst', `${RUN}/state.md`), true],
  ['requirements-analyst edits the design', { ...APPROVED, [`${RUN}/design.md`]: 'x' }, edit('waypoint:requirements-analyst', `${RUN}/design.md`), true],
  ['requirements-analyst edits a test', APPROVED, edit('waypoint:requirements-analyst', 'tests/pricing.test.js'), true],
  ['requirements-analyst edits the implementation', APPROVED, edit('waypoint:requirements-analyst', 'src/pricing.js'), true],
  // solution-designer: its run's design.md, and ADRs.
  ['solution-designer writes design.md', APPROVED, tool('waypoint:solution-designer', 'Write', { file_path: `${RUN}/design.md`, content: 'x' }), false],
  ['solution-designer adds an ADR', APPROVED, tool('waypoint:solution-designer', 'Write', { file_path: 'docs/adr/0003-pricing-engine.md', content: 'x' }), false],
  ['solution-designer edits the requirements', APPROVED, edit('waypoint:solution-designer', `${RUN}/requirements.md`), true],
  ['solution-designer edits the implementation', APPROVED, edit('waypoint:solution-designer', 'src/pricing.js'), true],
  ['solution-designer: Bash rm the implementation', APPROVED, tool('waypoint:solution-designer', 'Bash', { command: 'rm src/pricing.js' }), true],
  // solution-reviewer: nothing.
  ['solution-reviewer writes design.md', APPROVED, tool('waypoint:solution-reviewer', 'Write', { file_path: `${RUN}/design.md`, content: 'x' }), true],
  ['solution-reviewer edits a test', null, edit('waypoint:solution-reviewer', 'tests/pricing.test.js'), true],
  ['solution-reviewer: Bash git hash-object', null, tool('waypoint:solution-reviewer', 'Bash', { command: `git hash-object ${RUN}/requirements.md` }), false],
  ['solution-reviewer: Bash restore a file', null, tool('waypoint:solution-reviewer', 'Bash', { command: 'git checkout HEAD~1 -- src/pricing.js' }), true],
  // docs-updater: READMEs, docs/, wiki/ and its wiki clone.
  ['docs-updater edits README.md', null, edit('waypoint:docs-updater', 'README.md'), false],
  ['docs-updater writes docs/', null, tool('waypoint:docs-updater', 'Write', { file_path: 'docs/guide.md', content: 'x' }), false],
  ['docs-updater writes wiki/', null, tool('waypoint:docs-updater', 'Write', { file_path: 'wiki/Home.md', content: 'x' }), false],
  ['docs-updater writes its wiki clone', null, tool('waypoint:docs-updater', 'Write', { file_path: '.workflow/wiki-scratch/Home.md', content: 'x' }), false],
  ['docs-updater edits the implementation', null, edit('waypoint:docs-updater', 'src/pricing.js'), true],
  ['docs-updater edits a test', null, edit('waypoint:docs-updater', 'tests/pricing.test.js'), true],
  ['docs-updater writes a test under docs/', null, tool('waypoint:docs-updater', 'Write', { file_path: 'docs/example.test.js', content: 'x' }), true],
  ['docs-updater edits the requirements', null, edit('waypoint:docs-updater', `${RUN}/requirements.md`), true],
  ['docs-updater: Bash sed -i README.md', null, tool('waypoint:docs-updater', 'Bash', { command: "sed -i 's/Shop/Store/' README.md" }), false],
  ['docs-updater: Bash sed -i the implementation', null, tool('waypoint:docs-updater', 'Bash', { command: "sed -i 's/a/b/' src/pricing.js" }), true],
  ['docs-updater: Bash commit in the wiki clone', { '.workflow/wiki-scratch/Home.md': 'x' },
    tool('waypoint:docs-updater', 'Bash', { command: 'git -C .workflow/wiki-scratch add -A && git -C .workflow/wiki-scratch commit -m "Update Home"' }), false],
  ['docs-updater: Bash rm -rf the project', null, tool('waypoint:docs-updater', 'Bash', { command: 'rm -rf .' }), true],
  // Report agents: their reports.
  ['report-generator writes its report', null, tool('waypoint:report-generator', 'Write', { file_path: 'reports/2026-12-23-member-pricing.md', content: 'x' }), false],
  ['report-generator writes a metrics report', null, tool('waypoint:report-generator', 'Write', { file_path: 'reports/metrics/weekly-2026-12-23.md', content: 'x' }), true],
  ['report-generator edits state.md', APPROVED, edit('waypoint:report-generator', `${RUN}/state.md`), true],
  ['report-generator edits README.md', null, edit('waypoint:report-generator', 'README.md'), true],
  ['quality-reporter writes a metrics report', null, tool('waypoint:quality-reporter', 'Write', { file_path: 'reports/metrics/weekly-2026-12-23.md', content: 'x' }), false],
  ['quality-reporter writes a post-change report', null, tool('waypoint:quality-reporter', 'Write', { file_path: 'reports/2026-12-23-member-pricing.md', content: 'x' }), true],
  ['quality-reporter edits the implementation', null, edit('waypoint:quality-reporter', 'src/pricing.js'), true],
  ['quality-reporter: Bash redirect into the implementation', null, tool('waypoint:quality-reporter', 'Bash', { command: 'echo x > src/pricing.js' }), true],
  // Other agents.
  ['a Waypoint agent with no scope writes anything', null, tool('waypoint:release-notes-writer', 'Write', { file_path: 'CHANGELOG.md', content: 'x' }), true],
  ['a Waypoint agent with no scope: Bash rm', null, tool('waypoint:release-notes-writer', 'Bash', { command: 'rm src/pricing.js' }), true],
  ['a built-in agent (bare name) edits a test', null, edit('general-purpose', 'tests/pricing.test.js'), false],
  ['another plugin\'s docs-updater edits the implementation', null, edit('other:docs-updater', 'src/pricing.js'), false],
  ['a scoped agent writes outside the project', null, tool('waypoint:report-generator', 'Write', { file_path: '../elsewhere/x.md', content: 'x' }), false],
];

const GLOBS = [
  ['**/*.test.*', 'tests/pricing.test.js', true], ['**/*.test.*', 'pricing.test.js', true],
  ['tests/**', 'tests/a/b.js', true], ['tests/**', 'src/tests.js', false],
  ['**/__snapshots__/**', 'src/__snapshots__/a.snap', true], ['*.feature', 'a/b.feature', false],
  ['**/*.feature', 'features/a.feature', true],
];

function testHook() {
  const errors = [];
  for (const [glob, p, want] of GLOBS) {
    if (globToRegex(glob).test(p) !== want) errors.push(`glob ${glob} on ${p}: expected ${want}`);
  }
  const roots = [];
  try {
    for (const [name, files, make, want, says] of CASES) {
      const root = project(files);
      roots.push(root);
      const input = { cwd: root, ...(typeof make === 'function' ? make(root) : make) };
      const reason = decide(input, {});
      if (Boolean(reason) !== want) errors.push(`${name}: expected ${want ? 'deny' : 'allow'}, got ${reason ? `deny (${reason.slice(0, 80)}…)` : 'allow'}`);
      else if (reason && says && !says.test(reason)) errors.push(`${name}: denial should match ${says}, got: ${reason.slice(0, 300)}`);
      if (reason && !reason.startsWith('Waypoint:')) errors.push(`${name}: denial doesn't say where it comes from`);
    }
    // The real process, as Claude Code runs it: JSON on stdin, a deny decision on stdout, exit 0.
    const root = project();
    roots.push(root);
    const run = spawnSync(process.execPath, [HOOK], {
      input: JSON.stringify({ cwd: root, ...edit('waypoint:bug-fixer', 'tests/pricing.test.js') }),
      encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: root },
    });
    let out = null;
    try { out = JSON.parse(run.stdout); } catch { /* reported below */ }
    const d = out && out.hookSpecificOutput;
    if (run.status !== 0 || !d || d.permissionDecision !== 'deny' || !/test-changes\.md/.test(d.permissionDecisionReason)
      || !/\.workflow\/member-pricing\//.test(d.permissionDecisionReason)) {
      errors.push(`hook process: expected exit 0 and a deny naming .workflow/member-pricing/test-changes.md, got exit ${run.status}, stdout ${run.stdout.slice(0, 200)}`);
    }
    const quiet = spawnSync(process.execPath, [HOOK], { input: 'not json', encoding: 'utf8' });
    if (quiet.status !== 0 || quiet.stdout) errors.push('hook process: unparseable input should allow silently');

    // A symbolic link to a test file is the test file (skipped where links can't be made).
    const linked = project();
    roots.push(linked);
    let canLink = true;
    try { fs.symlinkSync(path.join(linked, 'tests', 'pricing.test.js'), path.join(linked, 'src', 'alias.js')); } catch { canLink = false; }
    if (canLink && !decide({ cwd: linked, ...edit('waypoint:bug-fixer', 'src/alias.js') }, {})) {
      errors.push('symlink: an Edit through a link to a test file should be denied');
    }

    errors.push(...testBoundary(roots));
  } finally {
    for (const r of roots) fs.rmSync(r, { recursive: true, force: true });
  }
  // hooks.json: the shape Claude Code reads, pointing at this script.
  const hooks = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'hooks', 'hooks.json'), 'utf8'));
  const entries = (hooks.hooks && hooks.hooks.PreToolUse) || [];
  const wired = entries.find((e) => /\bEdit\b/.test(e.matcher) && /\bWrite\b/.test(e.matcher) && /\bBash\b/.test(e.matcher)
    && (e.hooks || []).some((h) => h.type === 'command' && h.command.includes('${CLAUDE_PLUGIN_ROOT}/hooks/protect-test-expectations.js')));
  if (!wired) errors.push('hooks/hooks.json: no PreToolUse entry for Edit|Write|...|Bash running ${CLAUDE_PLUGIN_ROOT}/hooks/protect-test-expectations.js');
  for (const event of ['SubagentStart', 'SubagentStop']) {
    const runs = ((hooks.hooks && hooks.hooks[event]) || []).some((e) => (e.hooks || []).some((h) => h.type === 'command'
      && h.command.includes('${CLAUDE_PLUGIN_ROOT}/hooks/protect-test-expectations.js')));
    if (!runs) errors.push(`hooks/hooks.json: no ${event} entry running \${CLAUDE_PLUGIN_ROOT}/hooks/protect-test-expectations.js`);
  }
  return errors;
}

/**
 * SubagentStart/SubagentStop: a baseline at start, and at stop the changes PreToolUse couldn't see
 * (here made directly on disk, as a script the agent ran would).
 */
function testBoundary(roots) {
  const errors = [];
  const agent = (root, id, type = 'waypoint:bug-fixer') => ({ cwd: root, agent_type: type, agent_id: id });
  const STOP_CASES = [
    // [name, project files, change made during the agent's run, expected problem count, agent]
    ['nothing changed', null, () => {}, 0],
    ['test edited without a declaration', null, (r) => write(r, 'tests/pricing.test.js', 'weakened();\n'), 1],
    ['test deleted', null, (r) => fs.rmSync(path.join(r, 'tests', 'pricing.test.js')), 1],
    ['test edited with a valid declaration', { ...APPROVED, [DECL]: GOOD_DECL }, (r) => write(r, 'tests/pricing.test.js', 'fixed();\n'), 0],
    ['new test file added', null, (r) => write(r, 'tests/regression.test.js', 'test();\n'), 0],
    ['implementation changed', null, (r) => write(r, 'src/pricing.js', 'fixed\n'), 0],
    ['requirements changed', APPROVED, (r) => write(r, `${RUN}/requirements.md`, REQS_PLUS), 1],
    ['declaration written (allowed)', APPROVED, (r) => write(r, DECL, '- note\n'), 0],
    ['run record created', null, (r) => write(r, '.workflow/fake/requirements.md', REQS), 1],
    ['test edited, declared, then committed by the agent (stale)', { ...APPROVED, [DECL]: GOOD_DECL },
      (r) => { write(r, 'tests/pricing.test.js', 'fixed();\n'); commit(r, 'fix'); write(r, 'tests/pricing.test.js', 'again();\n'); }, 1],
    ['test author edits a test', null, (r) => write(r, 'tests/pricing.test.js', 'stronger();\n'), 0, 'waypoint:unit-test-author'],
    ['test author changes the requirements', APPROVED, (r) => write(r, `${RUN}/requirements.md`, REQS_PLUS), 1, 'waypoint:unit-test-author'],
    ['test author writes test-changes.md', APPROVED, (r) => write(r, DECL, GOOD_DECL), 1, 'waypoint:e2e-test-author'],
    ['qa-reviewer updates traceability.md', APPROVED, (r) => write(r, `${RUN}/traceability.md`, 'verdicts'), 0, 'waypoint:qa-reviewer'],
    ['requirements-analyst writes requirements.md', APPROVED, (r) => write(r, `${RUN}/requirements.md`, REQS_PLUS), 0, 'waypoint:requirements-analyst'],
    ['requirements-analyst changes state.md', APPROVED, (r) => write(r, `${RUN}/state.md`, 'status: complete\n'), 1, 'waypoint:requirements-analyst'],
    ['requirements-analyst changes the implementation', APPROVED, (r) => write(r, 'src/pricing.js', 'x\n'), 1, 'waypoint:requirements-analyst'],
    ['solution-designer writes design.md and an ADR', APPROVED,
      (r) => { write(r, `${RUN}/design.md`, 'x'); write(r, 'docs/adr/0001-x.md', 'x'); }, 0, 'waypoint:solution-designer'],
    ['docs-updater updates README and its wiki clone', null,
      (r) => { write(r, 'README.md', '# Store\n'); write(r, '.workflow/wiki-scratch/Home.md', 'x'); }, 0, 'waypoint:docs-updater'],
    ['docs-updater changes a test and the implementation', null,
      (r) => { write(r, 'tests/pricing.test.js', 'x\n'); write(r, 'src/pricing.js', 'x\n'); }, 2, 'waypoint:docs-updater'],
    ['docs-updater creates a stray file', null, (r) => write(r, 'notes.txt', 'x'), 1, 'waypoint:docs-updater'],
    ['docs-updater deletes a committed file', null, (r) => fs.rmSync(path.join(r, 'src', 'pricing.js')), 1, 'waypoint:docs-updater'],
    ['report-generator writes its report', null, (r) => write(r, 'reports/2026-12-23-member-pricing.md', 'x'), 0, 'waypoint:report-generator'],
    ['report-generator changes README', null, (r) => write(r, 'README.md', 'x'), 1, 'waypoint:report-generator'],
    ['quality-reporter writes metrics', null, (r) => write(r, 'reports/metrics/weekly-2026-12-23.md', 'x'), 0, 'waypoint:quality-reporter'],
    ['solution-reviewer changes nothing', null, () => {}, 0, 'waypoint:solution-reviewer'],
    ['solution-reviewer changes the implementation', null, (r) => write(r, 'src/pricing.js', 'x\n'), 1, 'waypoint:solution-reviewer'],
    ['a Waypoint agent with no scope creates a file', null, (r) => write(r, 'CHANGELOG.md', 'x'), 1, 'waypoint:release-notes-writer'],
    // Committed during the run: absent from both snapshots, so only the starting commit shows them.
    ['solution-reviewer changes the implementation and commits it', null,
      (r) => { write(r, 'src/pricing.js', 'x\n'); commit(r, 'tweak'); }, 1, 'waypoint:solution-reviewer'],
    ['requirements-analyst commits a new file', APPROVED, (r) => { write(r, 'notes.md', 'x'); commit(r, 'notes'); }, 1, 'waypoint:requirements-analyst'],
    ['report-generator commits a change, then reverts it in a second commit', null,
      (r) => { write(r, 'README.md', 'x'); commit(r, 'one'); write(r, 'README.md', '# Shop\n'); commit(r, 'two'); }, 0, 'waypoint:report-generator'],
    ['solution-reviewer deletes a committed file and commits that', null,
      (r) => { fs.rmSync(path.join(r, 'src', 'pricing.js')); commit(r, 'remove'); }, 1, 'waypoint:solution-reviewer'],
    ['bug-fixer commits an undeclared test change', null,
      (r) => { write(r, 'tests/pricing.test.js', 'weakened();\n'); commit(r, 'fix'); }, 1],
    ['implementer adds a new test and commits it', null,
      (r) => { write(r, 'tests/regression.test.js', 'test();\n'); commit(r, 'add'); }, 0, 'waypoint:implementer'],
    ['implementer commits an implementation change', null, (r) => { write(r, 'src/pricing.js', 'x\n'); commit(r, 'impl'); }, 0, 'waypoint:implementer'],
  ];
  for (const [name, files, change, want, type] of STOP_CASES) {
    const root = project(files);
    roots.push(root);
    recordBaseline(agent(root, 'a1', type));
    change(root);
    const got = boundaryProblems(agent(root, 'a1', type));
    if (got.length !== want) errors.push(`boundary, ${name}: expected ${want} problem(s), got ${got.length} (${got.join('; ')})`);
  }
  const unguarded = project();
  roots.push(unguarded);
  recordBaseline({ cwd: unguarded, agent_type: 'general-purpose', agent_id: 'u1' });
  if (fs.existsSync(path.join(unguarded, '.workflow', '.baselines'))) errors.push('boundary: a non-Waypoint agent should get no baseline');

  // The real process: SubagentStart writes the baseline; SubagentStop blocks once, then lets go.
  const root = project();
  roots.push(root);
  const hook = (event, extra = {}) => spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ ...agent(root, 'p1'), hook_event_name: event, ...extra }),
    encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  const start = hook('SubagentStart');
  if (start.status !== 0 || start.stdout || !fs.existsSync(path.join(root, '.workflow', '.baselines', 'p1.json'))) {
    errors.push(`boundary process: SubagentStart should write .workflow/.baselines/p1.json silently, got exit ${start.status}, stdout ${start.stdout}`);
  }
  if (!decide({ cwd: root, ...tool('waypoint:bug-fixer', 'Write', { file_path: '.workflow/.baselines/p1.json', content: '{}' }) }, {})) {
    errors.push('boundary: the baseline file should be a protected record');
  }
  write(root, 'tests/pricing.test.js', 'weakened();\n');
  const stop = hook('SubagentStop', { stop_hook_active: false });
  let out = null;
  try { out = JSON.parse(stop.stdout); } catch { /* reported below */ }
  if (stop.status !== 0 || !out || out.decision !== 'block' || !/tests\/pricing\.test\.js/.test(out.reason || '')) {
    errors.push(`boundary process: SubagentStop should block naming tests/pricing.test.js, got exit ${stop.status}, stdout ${stop.stdout.slice(0, 200)}`);
  }
  if (readLog(root).length) errors.push('integrity: a stop the hook blocked should record nothing yet');
  const again = hook('SubagentStop', { stop_hook_active: true });
  if (again.status !== 0 || again.stdout || fs.existsSync(path.join(root, '.workflow', '.baselines', 'p1.json'))) {
    errors.push('boundary process: a second SubagentStop should let the agent stop and remove its baseline');
  }
  // The violation left after the one block reaches the orchestrator, in the integrity log.
  const left = readLog(root);
  if (left.length !== 1 || left[0].result !== 'violations' || !/tests\/pricing\.test\.js/.test(left[0].problems.join(' '))
    || left[0].agentType !== 'waypoint:bug-fixer' || left[0].agentId !== 'p1' || left[0].startedHead !== head(root)) {
    errors.push(`integrity: a second stop with problems left should record result "violations" naming them, got ${JSON.stringify(left)}`);
  }
  if (!decide({ cwd: root, ...tool('waypoint:bug-fixer', 'Write', { file_path: '.workflow/.integrity.jsonl', content: '{}' }) }, {})) {
    errors.push('integrity: the integrity log should be a protected record');
  }
  if (!decide({ cwd: root, ...tool('waypoint:bug-fixer', 'Bash', { command: 'echo {} >> .workflow/.integrity.jsonl' }) }, {})) {
    errors.push('integrity: a Bash command writing the integrity log should be refused');
  }
  errors.push(...testIntegrity(roots));
  return errors;
}

const readLog = (root) => (read(path.join(root, '.workflow', '.integrity.jsonl')) || '').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };

/**
 * The integrity log: every Waypoint agent that stops gets one line, and "couldn't check" is never
 * recorded as "checked and clean".
 */
function testIntegrity(roots) {
  const errors = [];
  const run = (root, id, event, extra = {}, type = 'waypoint:bug-fixer') => spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ cwd: root, agent_type: type, agent_id: id, hook_event_name: event, ...extra }),
    encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  });
  const last = (root) => readLog(root).slice(-1)[0];
  const expect = (what, entry, result, check = () => true) => {
    if (!entry || entry.result !== result || !check(entry)) errors.push(`integrity, ${what}: expected result "${result}", got ${JSON.stringify(entry)}`);
  };

  // Clean run: verified, and the comparison it ran is recorded with it.
  let root = project(APPROVED);
  roots.push(root);
  run(root, 'c1', 'SubagentStart');
  write(root, 'src/pricing.js', 'fixed\n');
  run(root, 'c1', 'SubagentStop');
  expect('a clean run', last(root), 'verified', (e) => e.problems.length === 0 && e.reason == null && e.startedHead === head(root) && e.runs.includes('member-pricing'));

  // Blocked once, then put right: verified, with what it corrected.
  run(root, 'c2', 'SubagentStart');
  write(root, 'tests/pricing.test.js', 'weakened();\n');
  const blocked = run(root, 'c2', 'SubagentStop');
  if (!/"decision":"block"/.test(blocked.stdout)) errors.push('integrity: the first stop with a problem should block');
  write(root, 'tests/pricing.test.js', 'test();\n');
  run(root, 'c2', 'SubagentStop', { stop_hook_active: true });
  expect('a run corrected after one block', last(root), 'verified', (e) => e.corrected.length === 1 && /tests\/pricing\.test\.js/.test(e.corrected[0]));

  // A committed change outside the scope, left after the block: violations, said to be committed.
  run(root, 'c3', 'SubagentStart', {}, 'waypoint:solution-reviewer');
  write(root, 'README.md', 'reviewer was here\n');
  commit(root, 'reviewer commit');
  const told = run(root, 'c3', 'SubagentStop', {}, 'waypoint:solution-reviewer');
  if (!/README\.md was changed and committed/.test(told.stdout)) errors.push(`integrity: the block should name the committed change, got ${told.stdout.slice(0, 300)}`);
  run(root, 'c3', 'SubagentStop', { stop_hook_active: true }, 'waypoint:solution-reviewer');
  expect('a committed change left in place', last(root), 'violations', (e) => /README\.md was changed and committed/.test(e.problems.join(' ')));

  // No baseline (resumed, or SubagentStart never ran): unverified, never verified.
  run(root, 'c4', 'SubagentStop');
  expect('a stop with no baseline', last(root), 'unverified', (e) => /no baseline/.test(e.reason));

  // A baseline that says the project was too big to snapshot: unverified, with that reason.
  write(root, '.workflow/.baselines/c5.json', JSON.stringify({ head: head(root), unverifiable: 'too many files' }));
  run(root, 'c5', 'SubagentStop');
  expect('a project too big to snapshot', last(root), 'unverified', (e) => /too many files/.test(e.reason));

  // A starting commit git no longer has: unverified, since committed changes can't be listed.
  write(root, '.workflow/.baselines/c6.json', JSON.stringify({ head: 'f'.repeat(40), files: {} }));
  run(root, 'c6', 'SubagentStop');
  expect('a starting commit that no longer exists', last(root), 'unverified', (e) => /couldn't list/.test(e.reason));

  // A corrupt baseline: unverified (the check failed), not a crash and not verified.
  write(root, '.workflow/.baselines/c7.json', '{not json');
  const corrupt = run(root, 'c7', 'SubagentStop');
  if (corrupt.status !== 0) errors.push('integrity: a corrupt baseline should not crash the hook');
  expect('a corrupt baseline', last(root), 'unverified', (e) => /the check failed/.test(e.reason));

  // Another plugin's agent records nothing.
  const count = readLog(root).length;
  run(root, 'o1', 'SubagentStart', {}, 'general-purpose');
  run(root, 'o1', 'SubagentStop', {}, 'general-purpose');
  if (readLog(root).length !== count) errors.push('integrity: a non-Waypoint agent should record nothing');
  return errors;
}

if (require.main === module) {
  const errors = testHook();
  for (const e of errors) console.error(`  ✗ ${e}`);
  console.log(errors.length ? `${errors.length} problem(s)` : `test-protection hook OK (${CASES.length} cases)`);
  process.exit(errors.length ? 1 : 0);
}

module.exports = { testHook };
