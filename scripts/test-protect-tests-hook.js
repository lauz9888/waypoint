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
const { decide, globToRegex } = require(HOOK);

const REQS = '# Requirements\n\n- **REQ-001:** members get 10% off.\n';
const write = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-hook-'));
  write(root, 'src/pricing.js', 'module.exports = {};\n');
  write(root, 'tests/pricing.test.js', 'test();\n');
  write(root, 'src/cart.spec.ts', 'test();\n');
  write(root, '.workflow/member-pricing/requirements.md', REQS);
  for (const [rel, text] of Object.entries(files || {})) write(root, rel, text);
  return root;
}

const edit = (agent, file) => ({ agent_type: agent, tool_name: 'Edit', tool_input: { file_path: file, old_string: 'a', new_string: 'b' } });
const tool = (agent, name, input) => ({ agent_type: agent, tool_name: name, tool_input: input });
const DECL = '.workflow/member-pricing/test-changes.md';
const RUN = '.workflow/member-pricing';
const blobHash = (text) => require('crypto').createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');
const GOOD_DECL = '- tests/pricing.test.js — REQ-001 — expects 85, REQ-001 says 90\n';
// The run as the orchestrator leaves it after Step 2.5: requirements approved, their hash recorded.
const APPROVED = { [`${RUN}/state.md`]: `step: 9-bug-fix\nstatus: in-progress\nrequirements-approved-hash: ${blobHash(REQS)}\n` };
const REQS_PLUS = `${REQS}- **REQ-002:** the test's 85 is right.\n`;

// [name, project files, input (paths relative to the project unless absolute), expect deny?]
const CASES = [
  ['bug-fixer edits a test, undeclared', null, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['bug-fixer edits a test, declared with a real REQ', { [DECL]: '- tests/pricing.test.js — REQ-001 — expects 85, REQ-001 says 90\n' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],
  ['declared with a REQ the requirements don\'t have', { [DECL]: '- tests/pricing.test.js — REQ-042 — expects 85, REQ-042 says 90\n' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared with no reason', { [DECL]: '- tests/pricing.test.js — REQ-001 —\n' }, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['declared for another file only', { [DECL]: '- tests/other.test.js — REQ-001 — expects 85, REQ-001 says 90\n' },
    edit('waypoint:bug-fixer', 'tests/pricing.test.js'), true],
  ['mechanical declaration, backticks and hyphens', { [DECL]: '* `tests/pricing.test.js` - mechanical - renamed import only\n' },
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
    [`${RUN}/state.md`]: `status: in-progress\n- \`requirements-approved-hash\`: \`${blobHash(REQS.replace(/\n/g, '\r\n'))}\`\n`,
    [DECL]: GOOD_DECL }, edit('waypoint:bug-fixer', 'tests/pricing.test.js'), false],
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
    for (const [name, files, make, want] of CASES) {
      const root = project(files);
      roots.push(root);
      const input = { cwd: root, ...(typeof make === 'function' ? make(root) : make) };
      const reason = decide(input, {});
      if (Boolean(reason) !== want) errors.push(`${name}: expected ${want ? 'deny' : 'allow'}, got ${reason ? `deny (${reason.slice(0, 80)}…)` : 'allow'}`);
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
  } finally {
    for (const r of roots) fs.rmSync(r, { recursive: true, force: true });
  }
  // hooks.json: the shape Claude Code reads, pointing at this script.
  const hooks = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'hooks', 'hooks.json'), 'utf8'));
  const entries = (hooks.hooks && hooks.hooks.PreToolUse) || [];
  const wired = entries.find((e) => /\bEdit\b/.test(e.matcher) && /\bWrite\b/.test(e.matcher) && /\bBash\b/.test(e.matcher)
    && (e.hooks || []).some((h) => h.type === 'command' && h.command.includes('${CLAUDE_PLUGIN_ROOT}/hooks/protect-test-expectations.js')));
  if (!wired) errors.push('hooks/hooks.json: no PreToolUse entry for Edit|Write|...|Bash running ${CLAUDE_PLUGIN_ROOT}/hooks/protect-test-expectations.js');
  return errors;
}

if (require.main === module) {
  const errors = testHook();
  for (const e of errors) console.error(`  ✗ ${e}`);
  console.log(errors.length ? `${errors.length} problem(s)` : `test-protection hook OK (${CASES.length} cases)`);
  process.exit(errors.length ? 1 : 0);
}

module.exports = { testHook };
