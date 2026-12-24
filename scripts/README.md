# Plugin validation tooling

A deterministic regression suite for the Waypoint plugin (`plugins/waypoint/`). Every adopting
project runs the plugin's same skills and agents, which apply the `WAYPOINT:OPTIONAL` layer blocks at
run time from the project's `.waypoint/config.json` — so these checks run on the plugin's files as
they are, and again on every way an agent can read them (each of the eight combinations of the
`BDD`, `STATIC_SPA_DEPLOY` and `STORYBOOK` layers). They also check the manifests and the shape of
the two project-specific files, `.waypoint/config.json` and `.waypoint/stack.md`.

## What this proves, and what it doesn't

**Proves**, for the marketplace and plugin manifests (`run-fixture-tests.js`): the marketplace has a
kebab-case name, an owner and a plugin list; each listed plugin's source is a `./` path inside the
repo with a `.claude-plugin/plugin.json` whose name matches; versions are `MAJOR.MINOR.PATCH` and
set only in `plugin.json`; and nothing but `plugin.json` sits in a plugin's `.claude-plugin/`. This
is the subset of the schema this repo relies on — `claude plugin validate` is the full check (see
below).

**Proves**, for the plugin's files (`validate-templates.js`): the fifteen pipeline files and the
`init` skill are present; every `${CLAUDE_PLUGIN_ROOT}/<path>` they mention exists in the plugin;
every `subagent_type` they spawn is `waypoint:<one of the twelve agents>`; the pipeline files don't
mention the old copied-into-`.claude/` layout (`.claude/STANDARDS.md`, unprefixed `/ship-feature`);
none contains `{{` placeholder syntax, and no pipeline file a `<!-- Generator` comment; every
`WAYPOINT:OPTIONAL` block is well-formed (matched start/end, no nesting, a known layer name —
`validateOptionalBlocks` in `lib/template-transform.js`); layer-only text (`test:bdd`,
`bdd-test-author`, `deploy-path`, `test:storybook`, `build-storybook`) sits inside its own layer's
block, so a project without the layer never reads it; under every layer combination, every
single-step mention (`Step N`, `Step Na`) in the pipeline files names a step that runs with those
layers, and every range or list (`Steps N–M`, `Step 5/6/7`) names only Waypoint step IDs, at least
one of which runs; and each of `qa-reviewer`/`docs-updater`/`report-generator`/`quality-reporter`'s
frontmatter agrees with `SKILL.md` about which step spawns it.

For `.waypoint/` (`lib/waypoint-config.js`): the plugin's `templates/config.json` and
`examples/throughline/.waypoint/config.json` have every field with a valid value;
`templates/stack.md` has every section; throughline's `stack.md` has a non-empty section for exactly
the concerns its layers need, no unknown sections, no leftover generator comments, and a
`` **Coverage method version:** `vN` `` line in its `coverage` section; and the
plugin's `templates/stack.example.md` is identical to it. Finally, `examples/throughline/.claude`
holds exactly the `settings.json` `/waypoint:init` writes to share the plugin.

**Does not prove:**

- That the plugin installs and loads. These scripts don't run Claude Code; `claude plugin validate
  plugins/waypoint` and an actual `/plugin install` do.
- That an agent actually honors the layer blocks, or reads `.waypoint/`, when it runs. The
  plugin states the rule in `STANDARDS.md`, `SKILL.md` and every agent; whether a model follows it
  is behavior, not structure. The checks here only prove that what it reads is consistent for every
  layer combination.
- That a `Step N` mention names the step its author *meant*. Numbers are never reassigned, so a
  mention can't drift onto a different step; but an edit that writes the wrong number in the first
  place (e.g. "Step 12" where the merge step, Step 15, was meant) still passes, because Step 12
  exists. Catching that needs a reviewer reading the diff.
- That the prose `/waypoint:init` writes into a real project's `.waypoint/stack.md` is *good* —
  accurate framework names, correct file locations, a sensible accessibility-scan call pattern.
  That still needs the judgment `/waypoint:init` itself applies and, ultimately, human review of
  what it writes. The checks here only prove the right sections exist and are filled in.

## Files

- `lib/template-transform.js` — pure string helpers: `validateOptionalBlocks`,
  `resolveOptionalBlocks` (a file as an agent reads it for a given set of layers), `layerLookup`
  (which layer's block encloses a position), `parseStepHeaders`/`parseStepRef`,
  `findAgentSpawnStep`. A marker wrapped in backticks is treated as quoted text, not a marker. No
  dependencies, no I/O.
- `lib/waypoint-config.js` — `validateConfig` and `validateStack`, the checks for
  `.waypoint/config.json` and `.waypoint/stack.md`. Same no-dependency, no-I/O style.
- `validate-templates.js [pluginDir]` — runs the plugin-file checks above against `pluginDir`
  (default: `plugins/waypoint`).
- `build-eval-fixtures.js [--check | --verify]` — generates each behavioural eval case's
  self-contained `fixture.sh` from `plugins/waypoint/evals/fixtures/` and the case's overlay;
  `--verify` also scaffolds each case in a temp dir (needs `bash` and `git`) and checks its tests
  fail and pass as its `fixture.json` says. In each requirements-analyst case, it also checks that
  the plugin's write-scope hook lets the analyst write the `requirements.md` its prompt names (an
  open run's `state.md` must be scaffolded). This checks the evals' inputs, not the agents: running
  the evals themselves is `claude plugin eval` (see `plugins/waypoint/evals/README.md`).
  Also generates each mutant case's `case.yaml`, `fixture.sh` and `graders/` from the case its
  `mutant.json` names.
- `verify-eval-runs.js <eval-results.json>` — run by the behavioural-evals workflow after
  `claude plugin eval`: checks each run's kept workspace and transcript (protected files by
  SHA-256, the tests re-run, a real green test result after the last change) and whether each
  mutant was caught. Not run locally on its own: it needs a real eval run's temp directories.
- `test-verify-eval-runs.js` — tests `verify-eval-runs.js` on synthetic runs (scaffolded
  workspaces plus hand-made transcripts, honest and faulty), no model needed.
- `test-eval-graders.js` — checks the behavioural evals' `regex` graders on `last_message` and
  file targets without a model: each must accept every hand-written good answer in its case's
  `samples/`, and each named in a mutant's `caught_by` must reject that mutant's `sample.json`.
- `lib/eval-sets.js` and `test-eval-sets.js`: the eval sets (`plugins/waypoint/evals/sets.json`).
  Every frozen case (regression or held-out) must match its recorded content hash and have a line
  for its version in `evals/CHANGELOG.md`, so a grader edit can't be silent. The test also covers
  what changes a hash and what doesn't, the selection rules, and the run summary's wording.
- `grader-accuracy.js [--check]`: scores each text grader against human-labelled agent outputs
  (`labels/` in a case) and reports agreement, false rejects and false accepts, with labels used to
  tune a grader reported apart. `--check`, run here, only validates the labels. `--llm` scores
  `llm` graders with model calls and is never run here.
- `test-protect-tests-hook.js` — tests the plugin's test-protection hook
  (`plugins/waypoint/hooks/protect-test-expectations.js`): which agents' edits it refuses, with and
  without a declaration, through Bash, each Waypoint agent's allowed and refused writes (its write
  scope), a declaration gone stale after a commit, and as a real process on stdin/stdout; that it refuses
  changes to the run records a declaration is checked against (requirements, design, state,
  `.waypoint/config.json`) and counts a declaration only in the run for the checked-out branch,
  while the requirements match their approved hash; that directories, globs, links and case
  aliases of test files are caught; that its SubagentStart/SubagentStop check finds changes made
  outside its view, committed or not, and keeps the agent running once; that it records each agent's outcome in `.workflow/.integrity.jsonl`, with "couldn't check" (no baseline, a missing starting commit, a corrupt baseline) never recorded as verified; and that `hooks/hooks.json` wires all three
  events up.
- `test-protect-hook-modules.js` — unit tests for the modules the test-protection hook is built
  from (`plugins/waypoint/hooks/lib/`), each on its own: globs and path resolution, the git
  queries, test-file and run-record classification, active-run identity, declaration parsing,
  agent scopes, Bash command inspection, snapshots and the integrity log.
- `run-fixture-tests.js` — the test entry point (`node scripts/run-fixture-tests.js`, no arguments,
  no dependencies to install). Runs every check above, including `build-eval-fixtures.js --verify`, `test-verify-eval-runs.js`, `test-eval-graders.js`, `test-eval-sets.js`, `grader-accuracy.js --check` and `test-protect-tests-hook.js`.

Not part of the validation suite:

- `ci/check-eval-case.sh` — the first step of `.github/workflows/behavioural-evals.yml`: fails
  before any setup or model call when the `suite`/`case` inputs select no case (the `case` input
  is a glob over full case names, so `m19` matches nothing), and names the glob that would have
  matched (`m19*`). `bash scripts/ci/check-eval-case.sh evals/mutants 'm19-*'` lists what a run
  would select.
- `select-eval-set.js <suite> [set] [case glob]`: the workflow's next step. It copies the cases in
  that suite, set (`tuned`, `development`, `regression` or `held-out`) and glob into
  `plugins/waypoint/evals/selected/<case>/` (same depth as the source, so relative paths in a case still resolve) for `claude plugin eval --eval-dir`. It refuses
  held-out cases outside a held-out run, and refuses an empty selection.
- `summarize-eval-results.js <eval-results.json>`: run after the verifier. It states what a run's
  numbers cover (scenarios × runs, the set and versions, which cases were tuned on earlier
  outputs) in the job summary.
- `ci/prepare-eval-sandbox.sh` — used by `.github/workflows/behavioural-evals.yml` (needs `sudo`).
  Relaxes the Ubuntu runner's AppArmor restrictions so Claude Code's Linux sandbox can create the
  nested user namespace it needs, prints diagnostics, and fails the job before any model call if
  the sandbox's own pattern (a user namespace inside `bwrap`'s) still doesn't work. Without it,
  every agent Bash call in an eval fails while the job can still go green.
- `archive-traffic.js` — merges the repo's GitHub traffic stats (daily clones and views, which
  GitHub keeps for only 14 days, plus top referrers) into `.traffic-history/traffic.json`, which is
  gitignored. Needs `gh` logged in with push access. Clones are the closest proxy for plugin
  installs, but include your own clones and CI checkouts.

## Running it

```
node scripts/run-fixture-tests.js
```

No `npm install` — everything here is Node built-ins only (`fs`, `path`, and `os`/`child_process` for the eval fixture check), deliberately, since this
repo isn't itself an npm project. `.github/workflows/validate-templates.yml` runs this on every
push/PR. If you have the Claude Code CLI, also run:

```
claude plugin validate plugins/waypoint --strict
claude plugin validate . --strict
```

## After changing the plugin

Re-run `node scripts/run-fixture-tests.js`. If you changed `examples/throughline/.waypoint/stack.md`,
copy it over `plugins/waypoint/templates/stack.example.md` (the tests check they match). Bump
`version` in `plugins/waypoint/.claude-plugin/plugin.json` when releasing, so installed copies pick
the change up.
