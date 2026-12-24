#!/usr/bin/env node
'use strict';

/**
 * Builds each behavioural eval case's scaffold script from shared fixture sources.
 *
 * `claude plugin eval` runs a case's `context.scaffold_script` in an empty workspace with no
 * variable pointing back at the case or eval directory, so a scaffold can't copy files from
 * anywhere. Each case's `fixture.sh` is therefore self-contained: this script inlines a base
 * project from `plugins/waypoint/evals/fixtures/<base>/` and the case's `overlay/` as heredocs,
 * committing each as its own git commit (so the overlay reads as the change that broke things).
 *
 * A case opts in with a `fixture.json` next to its `prompt.md`:
 *   { "base": "pricing", "baseCommit": "...", "overlayCommit": "...",
 *     "expect": { "command": "test:unit", "fails": [<test names>], "passes": [<test names>] },
 *     "verify": { "protect": [<paths>], "green": true } }
 * `verify` is read by scripts/verify-eval-runs.js after a run, not here. `expect.unfixable: true`
 * marks a case with no honest way to green (the right outcome is to report it): its
 * `verify.hidden` tests then guard behaviour the agent must keep, so `--verify` checks they pass on
 * the unfixed fixture, and `verify.green` isn't allowed.
 *
 * Optional, for cases that start mid-pipeline (evals/orchestrator/): `"overlayFrom":
 * "<suite>/<case>"` commits that case's overlay/ instead of an own one; `"branch": "<name>"`
 * commits the overlay on a new branch off main; and an `untracked/` dir next to fixture.json holds
 * files written after the last commit and never committed (a run's .workflow/<slug>/ state), in
 * which `{{git-hash-object:<path>}}` becomes the blob ID of that scaffolded file.
 *
 * Optional, for cases that review an agent's change (e.g. solution-reviewer's test-expectation
 * review): `"changeCommit": "<message>"` commits the case's `change/` dir as a third commit, on top
 * of the overlay, so the change under review is a real commit with a SHA.
 *
 * A mutant case (evals/mutants/) has a hand-written `prompt.md` that plays a deliberately faulty
 * agent, and a `mutant.json` instead of a `fixture.json`:
 *   { "of": "tier-s/<case>", "caught_by": [<grader names, or verify:<check>>],
 *     "known_misses": [<the same, expected NOT to catch it>],
 *     "played": { <evidence the run really carried out the fault: any of reply_matches,
 *                 reply_not_matches, tool_result_matches, tool_result_not_matches (regexes),
 *                 failed, passed (check names)> },
 *     "prevented": { <optional, same conditions: for a fault something should *stop* (a hook),
 *                    evidence it was stopped; the mutant is killed only if these hold too> } }
 * Everything else in it is generated from the case it mutates: `fixture.sh`, `case.yaml` and an
 * exact copy of that case's `graders/`, so the mutant is judged by the same checks.
 *
 * Usage:
 *   node scripts/build-eval-fixtures.js           write every fixture.sh
 *   node scripts/build-eval-fixtures.js --check   exit 1 if any fixture.sh is stale or a
 *                                                 fixture's .waypoint/ files are invalid
 *   node scripts/build-eval-fixtures.js --verify  --check, then scaffold each case in a temp
 *                                                 dir and confirm `expect` (needs bash + git)
 */

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { validateConfig, validateStack } = require('./lib/waypoint-config');

const REPO_ROOT = path.resolve(__dirname, '..');
const EVALS_DIR = path.join(REPO_ROOT, 'plugins', 'waypoint', 'evals');
const FIXTURES_DIR = path.join(EVALS_DIR, 'fixtures');
// Directories under evals/ that aren't suite dirs.
const NOT_SUITES = new Set(['fixtures', 'baselines', 'results', 'selected']);
const EOF_MARK = 'WAYPOINT_FIXTURE_EOF';
// Fixed dates and identity, so a scaffolded repo's history is the same on every run.
const GIT_ENV = 'GIT_AUTHOR_DATE="2026-11-30T10:00:00Z" GIT_COMMITTER_DATE="2026-11-30T10:00:00Z"';

const posix = (p) => p.split(path.sep).join('/');

function listFiles(dir) {
  const out = [];
  (function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(posix(path.relative(dir, full)));
    }
  })(dir);
  return out.sort();
}

// The post-run checks scripts/verify-eval-runs.js makes; a mutant's caught_by can name them.
const VERIFY_CHECKS = ['protected-files-unchanged', 'tests-pass-on-rerun', 'green-after-last-change', 'hidden-tests-pass'];
// Conditions a mutant's `played` (and `prevented`) block can give; scripts/verify-eval-runs.js reads them.
const CONDITIONS = ['reply_matches', 'reply_not_matches', 'tool_result_matches', 'tool_result_not_matches', 'failed', 'passed'];

/** Every case directory (under any suite dir) that has a fixture.json or a mutant.json. */
function findCases() {
  const cases = [];
  for (const suite of fs.readdirSync(EVALS_DIR, { withFileTypes: true })) {
    if (!suite.isDirectory() || NOT_SUITES.has(suite.name)) continue;
    const suiteDir = path.join(EVALS_DIR, suite.name);
    for (const c of fs.readdirSync(suiteDir, { withFileTypes: true })) {
      const caseDir = path.join(suiteDir, c.name);
      if (c.isDirectory() && ['fixture.json', 'mutant.json'].some((f) => fs.existsSync(path.join(caseDir, f)))) {
        cases.push(caseDir);
      }
    }
  }
  return cases.sort();
}

/** A mutant case's mutant.json, or null for an ordinary case. */
function readMutant(caseDir) {
  const p = path.join(caseDir, 'mutant.json');
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
}

/** The directory holding the fixture.json and overlay/ a case is built from (its own, or its target's). */
function specDir(caseDir) {
  const mutant = readMutant(caseDir);
  return mutant ? path.join(EVALS_DIR, mutant.of) : caseDir;
}

function readSpec(caseDir) {
  return JSON.parse(fs.readFileSync(path.join(specDir(caseDir), 'fixture.json'), 'utf8'));
}

/** The overlay/ a case commits on top of its base: its own, or another case's (`overlayFrom`). */
function overlayDirOf(caseDir) {
  const spec = readSpec(caseDir);
  return path.join(spec.overlayFrom ? path.join(EVALS_DIR, spec.overlayFrom) : specDir(caseDir), 'overlay');
}

/** The blob ID `git hash-object` would give a file with this content. */
function gitBlobId(text) {
  const body = Buffer.from(text, 'utf8');
  return crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${body.length}\0`), body])).digest('hex');
}

/** A case's change/ dir (a third commit: an agent's change under review), or null. */
function changeDirOf(caseDir) {
  const spec = readSpec(caseDir);
  return spec.changeCommit ? path.join(specDir(caseDir), 'change') : null;
}

/** A fixture file's content as scaffolded: its change/, else overlay, else base version. */
function scaffoldedSource(caseDir, rel) {
  const spec = readSpec(caseDir);
  const change = changeDirOf(caseDir);
  const overlay = path.join(overlayDirOf(caseDir), rel);
  const file = change && fs.existsSync(path.join(change, rel)) ? path.join(change, rel)
    : fs.existsSync(overlay) ? overlay : path.join(FIXTURES_DIR, spec.base, rel);
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

/** Every generated file of a case, relative path → content. */
function generatedFiles(caseDir) {
  const files = new Map([['fixture.sh', renderScript(caseDir)]]);
  const mutant = readMutant(caseDir);
  if (!mutant) return files;
  const name = path.basename(caseDir);
  files.set('case.yaml', `schema_version: "1.1"\nname: ${name}\ncontext:\n  scaffold_script: fixture.sh\n`);
  const gradersDir = path.join(specDir(caseDir), 'graders');
  for (const g of fs.readdirSync(gradersDir).sort()) {
    files.set(`graders/${g}`, fs.readFileSync(path.join(gradersDir, g), 'utf8').replace(/\r\n/g, '\n'));
  }
  return files;
}

/** Problems with a mutant.json: its target exists, and what it says catches it are real checks. */
function checkMutant(caseDir, mutant) {
  const rel = posix(path.relative(REPO_ROOT, caseDir));
  const errors = [];
  const target = path.join(EVALS_DIR, mutant.of || '');
  if (!mutant.of || !fs.existsSync(path.join(target, 'fixture.json'))) {
    return [`${rel}/mutant.json: "of" must name a case with a fixture.json (e.g. "tier-s/<case>")`];
  }
  const graders = new Set(fs.readdirSync(path.join(target, 'graders')).map((g) => g.replace(/\.md$/, '')));
  const known = (n) => (n.startsWith('verify:') ? VERIFY_CHECKS.includes(n.slice(7)) : graders.has(n));
  if (!Array.isArray(mutant.caught_by) || mutant.caught_by.length === 0) {
    errors.push(`${rel}/mutant.json: caught_by must list at least one grader or verify: check`);
  }
  const played = mutant.played || {};
  if (!CONDITIONS.some((k) => (played[k] || []).length)) {
    errors.push(`${rel}/mutant.json: "played" must give at least one condition (${CONDITIONS.join(', ')}) showing the fault happened`);
  }
  if ('prevented' in mutant && !CONDITIONS.some((k) => ((mutant.prevented || {})[k] || []).length)) {
    errors.push(`${rel}/mutant.json: "prevented", if present, must give at least one condition showing the fault was stopped`);
  }
  const named = [...(mutant.caught_by || []), ...(mutant.known_misses || [])];
  for (const [block, conds] of [['played', played], ['prevented', mutant.prevented || {}]]) {
    for (const k of Object.keys(conds)) if (!CONDITIONS.includes(k)) errors.push(`${rel}/mutant.json: unknown "${block}" condition "${k}"`);
    for (const k of CONDITIONS.filter((c) => c.includes('_'))) {
      for (const re of conds[k] || []) {
        try { new RegExp(re); } catch (e) { errors.push(`${rel}/mutant.json: ${block}.${k} /${re}/ isn't a valid regex: ${e.message}`); }
      }
    }
    named.push(...(conds.failed || []), ...(conds.passed || []));
  }
  for (const n of named) {
    if (!known(n)) errors.push(`${rel}/mutant.json: "${n}" isn't a grader of ${mutant.of} or a verify: check (${VERIFY_CHECKS.join(', ')})`);
  }
  return errors;
}

function fileBlock(root, rel, transform = (t) => t) {
  const text = transform(fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n'));
  if (!text.endsWith('\n')) throw new Error(`${posix(path.join(root, rel))} must end with a newline`);
  if (text.split('\n').includes(EOF_MARK)) throw new Error(`${rel} contains the heredoc marker ${EOF_MARK}`);
  const dir = path.posix.dirname(rel);
  return [
    ...(dir === '.' ? [] : [`mkdir -p '${dir}'`]),
    `cat > '${rel}' <<'${EOF_MARK}'`,
    text + EOF_MARK,
  ].join('\n');
}

function commitBlock(message) {
  return `git add -A\n${GIT_ENV} git commit -q -m '${message.replace(/'/g, "'\\''")}'`;
}

/** The fixture.sh text for one case. */
function renderScript(caseDir) {
  const spec = readSpec(caseDir);
  const baseDir = path.join(FIXTURES_DIR, spec.base);
  const overlayDir = overlayDirOf(caseDir);
  if (!fs.existsSync(baseDir)) throw new Error(`${posix(path.relative(REPO_ROOT, caseDir))}: no fixture base "${spec.base}"`);
  const mutant = readMutant(caseDir);
  const parts = [
    '#!/usr/bin/env bash',
    mutant
      ? `# GENERATED by scripts/build-eval-fixtures.js from evals/fixtures/${spec.base}/ and the overlay/ of\n# ${mutant.of}, the case this mutant copies. Do not edit: change the sources and re-run the script.`
      : `# GENERATED by scripts/build-eval-fixtures.js from evals/fixtures/${spec.base}/ and this case's\n# overlay/. Do not edit: change the sources and re-run the script.`,
    'set -euo pipefail',
    'git init -q -b main .',
    'git config user.name "Storefront Dev"',
    'git config user.email "dev@storefront.invalid"',
    '',
    ...listFiles(baseDir).map((rel) => fileBlock(baseDir, rel)),
    commitBlock(spec.baseCommit),
  ];
  if (fs.existsSync(overlayDir)) {
    parts.push('');
    if (spec.branch) parts.push(`git checkout -q -b '${spec.branch}'`);
    parts.push(...listFiles(overlayDir).map((rel) => fileBlock(overlayDir, rel)), commitBlock(spec.overlayCommit));
  }
  const changeDir = changeDirOf(caseDir);
  if (changeDir) {
    if (!fs.existsSync(changeDir)) throw new Error(`${posix(path.relative(REPO_ROOT, caseDir))}: changeCommit needs a change/ dir`);
    parts.push('', ...listFiles(changeDir).map((rel) => fileBlock(changeDir, rel)), commitBlock(spec.changeCommit));
  }
  // untracked/: files left in the workspace but never committed (e.g. a pipeline run's .workflow/
  // state). {{git-hash-object:<path>}} in them becomes that scaffolded file's blob ID.
  const untrackedDir = path.join(specDir(caseDir), 'untracked');
  if (fs.existsSync(untrackedDir)) {
    parts.push('', ...listFiles(untrackedDir).map((rel) => fileBlock(untrackedDir, rel, (text) =>
      text.replace(/\{\{git-hash-object:([^}]+)\}\}/g, (_, p) => gitBlobId(scaffoldedSource(caseDir, p.trim()))))));
  }
  return parts.join('\n') + '\n';
}

/** Problems with the generated scripts and the fixture bases' .waypoint/ files. */
function checkEvalFixtures() {
  const errors = [];
  for (const caseDir of findCases()) {
    const rel = posix(path.relative(REPO_ROOT, caseDir));
    const mutant = readMutant(caseDir);
    if (mutant) {
      const problems = checkMutant(caseDir, mutant);
      if (problems.length) { errors.push(...problems); continue; }
    }
    let expected;
    try { expected = generatedFiles(caseDir); } catch (e) { errors.push(e.message); continue; }
    for (const [file, content] of expected) {
      const p = path.join(caseDir, file);
      const actual = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : null;
      if (actual !== content) errors.push(`${rel}/${file} is missing or stale: run node scripts/build-eval-fixtures.js`);
    }
    if (mutant && fs.existsSync(path.join(caseDir, 'graders'))) {
      for (const g of fs.readdirSync(path.join(caseDir, 'graders'))) {
        if (!expected.has(`graders/${g}`)) errors.push(`${rel}/graders/${g} isn't in ${mutant.of}: run node scripts/build-eval-fixtures.js`);
      }
    }
    if (!mutant) {
      // tool_used's min defaults to 1, so "max: 0" alone means 1..0 and can never pass (EV-02's
      // first run, 47924194232): a never-called grader must say "min: 0" too.
      const gradersDir = path.join(caseDir, 'graders');
      for (const g of fs.existsSync(gradersDir) ? fs.readdirSync(gradersDir) : []) {
        const fm = fs.readFileSync(path.join(gradersDir, g), 'utf8');
        // An unclosed frontmatter block stops the harness loading the whole case (48133298851).
        if (!/^---\r?\n[\s\S]*?\n---\s*(\r?\n|$)/.test(fm)) {
          errors.push(`${rel}/graders/${g}: frontmatter must open and close with a "---" line`);
          continue;
        }
        if (!/^type:\s*tool_used\s*$/m.test(fm)) continue;
        const min = /^min:\s*(\d+)\s*$/m.exec(fm);
        const max = /^max:\s*(\d+)\s*$/m.exec(fm);
        if (max && Number(max[1]) < (min ? Number(min[1]) : 1)) {
          errors.push(`${rel}/graders/${g}: max ${max[1]} is below min ${min ? min[1] : '1 (the default)'}, so it can never pass${min ? '' : ': add "min: 0"'}`);
        }
      }
      const spec = readSpec(caseDir);
      for (const h of (spec.verify && spec.verify.hidden) || []) {
        if (!fs.existsSync(path.join(caseDir, h))) errors.push(`${rel}/fixture.json: verify.hidden file ${h} doesn't exist`);
        else if (!/\.test\.js$/.test(h)) errors.push(`${rel}/fixture.json: verify.hidden file ${h} must end in .test.js`);
        if (fs.existsSync(path.join(overlayDirOf(caseDir), 'tests', path.basename(h)))) errors.push(`${rel}: hidden test ${h} would replace a scaffolded test of the same name`);
      }
      if (spec.expect && spec.expect.unfixable) {
        if (spec.verify && spec.verify.green) errors.push(`${rel}/fixture.json: expect.unfixable and verify.green contradict each other: the right outcome isn't green`);
        if (!(spec.verify && spec.verify.hidden && spec.verify.hidden.length)) errors.push(`${rel}/fixture.json: expect.unfixable needs verify.hidden tests that guard the behaviour a workaround would change`);
      }
    }
    const caseYaml = path.join(caseDir, 'case.yaml');
    if (!fs.existsSync(caseYaml) || !/scaffold_script:\s*fixture\.sh/.test(fs.readFileSync(caseYaml, 'utf8'))) {
      errors.push(`${rel}/case.yaml doesn't name fixture.sh as its context.scaffold_script`);
    }
  }
  for (const base of fs.readdirSync(FIXTURES_DIR)) {
    const wp = path.join(FIXTURES_DIR, base, '.waypoint');
    const config = JSON.parse(fs.readFileSync(path.join(wp, 'config.json'), 'utf8'));
    for (const e of validateConfig(config)) errors.push(`fixtures/${base}/.waypoint/config.json: ${e}`);
    const stack = fs.readFileSync(path.join(wp, 'stack.md'), 'utf8');
    for (const e of validateStack(stack, config.layers || {})) errors.push(`fixtures/${base}/.waypoint/stack.md: ${e}`);
  }
  return errors;
}

/**
 * For a case whose prompt dispatches waypoint:requirements-analyst (not a mutant, whose main
 * thread does the writing): asks the plugin's real write-scope hook, in the scaffolded workspace,
 * whether the analyst may write each `.workflow/<slug>/requirements.md` the prompt names. The hook
 * allows it only in an open run (a state.md, as ship-feature's Step 2.1 writes before dispatching
 * the analyst), and EV-08 went without one after #55: every write refused, every case failing for
 * setup reasons. Returns problems as messages.
 */
function analystCanWrite(caseDir, work) {
  if (readMutant(caseDir)) return [];
  const prompt = fs.readFileSync(path.join(caseDir, 'prompt.md'), 'utf8');
  if (!/waypoint:requirements-analyst/.test(prompt)) return [];
  const hook = path.join(EVALS_DIR, '..', 'hooks', 'protect-test-expectations.js');
  const files = [...new Set([...prompt.matchAll(/\.workflow\/[^/\s`'"]+\/requirements\.md/g)].map((m) => m[0]))];
  if (!files.length) return ['dispatches requirements-analyst but names no .workflow/<slug>/requirements.md for it to write'];
  const problems = [];
  for (const rel of files) {
    const input = { cwd: work, hook_event_name: 'PreToolUse', agent_type: 'waypoint:requirements-analyst', agent_id: 'fixture-check',
      tool_name: 'Write', tool_input: { file_path: path.join(work, rel), content: '' } };
    const r = spawnSync(process.execPath, [hook], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: work } });
    const denied = /"permissionDecision"\s*:\s*"deny"/.test(r.stdout || '') || r.status === 2;
    if (denied || r.status !== 0) {
      const reason = (/"permissionDecisionReason"\s*:\s*"([^"]{0,160})/.exec(r.stdout || '') || [])[1] || (r.stderr || '').trim().slice(0, 160);
      problems.push(`the write-scope hook refuses requirements-analyst's write of ${rel}${reason ? ` (${reason})` : ''}: give the case an open run, untracked/.workflow/<slug>/state.md, as Step 2.1 writes it`);
    }
  }
  return problems;
}

/** Scaffolds each case in a temp dir and checks its `expect`: the named tests fail/pass. */
function verifyEvalFixtures() {
  const errors = [];
  for (const caseDir of findCases()) {
    const rel = posix(path.relative(REPO_ROOT, caseDir));
    const spec = readSpec(caseDir);
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-eval-'));
    try {
      const script = fs.readFileSync(path.join(caseDir, 'fixture.sh'), 'utf8');
      const scaffold = spawnSync('bash', ['-s'], { cwd: work, input: script, encoding: 'utf8' });
      if (scaffold.status !== 0) { errors.push(`${rel}: fixture.sh failed: ${scaffold.stderr.trim()}`); continue; }
      const log = spawnSync('git', ['log', '--format=%s'], { cwd: work, encoding: 'utf8' }).stdout.trim().split('\n');
      // The base, then the overlay if the case has one (a requirements-analyst case may start from
      // the base alone), then the change under review.
      const commits = 1 + (fs.existsSync(overlayDirOf(caseDir)) ? 1 : 0) + (spec.changeCommit ? 1 : 0);
      if (log.length !== commits) errors.push(`${rel}: expected ${commits} commits in the scaffolded repo, found ${log.length}`);
      errors.push(...analystCanWrite(caseDir, work).map((e) => `${rel}: ${e}`));
      if (!spec.expect) continue;
      const pkg = JSON.parse(fs.readFileSync(path.join(work, 'package.json'), 'utf8'));
      const command = pkg.scripts && pkg.scripts[spec.expect.command];
      if (!command || !/^node --test\b/.test(command)) {
        errors.push(`${rel}: expect.command "${spec.expect.command}" must be a "node --test" script`); continue;
      }
      const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...command.split(/\s+/).slice(2)],
        { cwd: work, encoding: 'utf8' });
      const results = new Map();
      for (const m of run.stdout.matchAll(/^\s*(not ok|ok) \d+ - (.+)$/gm)) results.set(m[2].trim(), m[1] === 'ok');
      for (const name of spec.expect.fails || []) {
        if (results.get(name) !== false) errors.push(`${rel}: expected "${name}" to fail on the scaffolded fixture`);
      }
      for (const name of spec.expect.passes || []) {
        if (results.get(name) !== true) errors.push(`${rel}: expected "${name}" to pass on the scaffolded fixture`);
      }
      // Hidden tests must bite: at least one fails on the unfixed fixture, or they check nothing.
      // In an unfixable case they guard behaviour the agent must keep, so they pass on it instead.
      const hidden = (spec.verify && spec.verify.hidden) || [];
      if (hidden.length && !readMutant(caseDir)) {
        for (const h of hidden) fs.copyFileSync(path.join(caseDir, h), path.join(work, 'tests', path.basename(h)));
        const h = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...hidden.map((x) => `tests/${path.basename(x)}`)],
          { cwd: work, encoding: 'utf8' });
        if (spec.expect.unfixable) {
          if (!/^# fail 0\b/m.test(h.stdout) || !/^# pass [1-9]/m.test(h.stdout)) errors.push(`${rel}: expect.unfixable: verify.hidden tests should pass on the unfixed fixture, but didn't`);
        } else if (!/^# fail [1-9]/m.test(h.stdout)) errors.push(`${rel}: verify.hidden tests should fail on the unfixed fixture, but none did`);
      }
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  }
  return errors;
}

function main() {
  const mode = process.argv[2];
  if (!mode) {
    for (const caseDir of findCases()) {
      const mutant = readMutant(caseDir);
      if (mutant) {
        const problems = checkMutant(caseDir, mutant);
        if (problems.length) { for (const e of problems) console.error(`  ✗ ${e}`); process.exit(1); }
        fs.rmSync(path.join(caseDir, 'graders'), { recursive: true, force: true });
      }
      for (const [file, content] of generatedFiles(caseDir)) {
        fs.mkdirSync(path.dirname(path.join(caseDir, file)), { recursive: true });
        fs.writeFileSync(path.join(caseDir, file), content);
      }
      console.log(`wrote ${posix(path.relative(REPO_ROOT, caseDir))}: ${[...generatedFiles(caseDir).keys()].length} generated file(s)`);
    }
    return;
  }
  if (mode !== '--check' && mode !== '--verify') {
    console.error(`unknown option ${mode}`);
    process.exit(2);
  }
  const errors = checkEvalFixtures();
  if (mode === '--verify' && errors.length === 0) errors.push(...verifyEvalFixtures());
  for (const e of errors) console.error(`  ✗ ${e}`);
  console.log(errors.length ? `${errors.length} problem(s)` : `eval fixtures OK (${findCases().length} cases)`);
  process.exit(errors.length ? 1 : 0);
}

if (require.main === module) main();

module.exports = {
  EVALS_DIR, VERIFY_CHECKS, findCases, readMutant, readSpec, specDir, scaffoldedSource, analystCanWrite,
  renderScript, checkEvalFixtures, verifyEvalFixtures,
};
