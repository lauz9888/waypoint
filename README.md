# Waypoint

[![Validate templates](https://github.com/lauz9888/waypoint/actions/workflows/validate-templates.yml/badge.svg)](https://github.com/lauz9888/waypoint/actions/workflows/validate-templates.yml)

A reusable, spec-first, test-first development pipeline for Claude Code — extracted from the
`throughline` project. Every change runs through requirements → design/review → test-first
unit (isolated, integrated, property-based)/BDD/e2e (across browsers and phone viewports)/Storybook (with
visual regression) → implementation → bug-fix loops → QA (with mutation testing) + coverage and performance
gates → manual test gate → merge → CI/CD → post-deploy smoke test → docs → a post-change report, orchestrated by the `/waypoint:ship-feature` skill. Every 10 releases
(configurable), or on demand via `/waypoint:quality-report`, a rollup report shows release velocity, defect
density, a shift-left analysis of when defects are caught, and requirement delivery time across
the whole history.

Waypoint is a Claude Code plugin; this repo is both its source (`plugins/waypoint/`) and its
marketplace. To adopt it in a project:

1. Install the plugin, in a Claude Code session:
   ```
   /plugin marketplace add lauz9888/waypoint
   /plugin install waypoint@waypoint
   ```
2. From your project, run `/waypoint:init` and answer the setup questions. It inspects your
   project's actual stack first and only asks what it can't detect, then writes your project's
   settings and stack facts to `.waypoint/config.json` and `.waypoint/stack.md` (plus
   `docs/adr/README.md`, a `.gitignore` entry, and — if you choose to share the plugin with
   collaborators — the plugin's entry in `.claude/settings.json`).
3. Review and commit those files, then run `/waypoint:ship-feature <change request>` for real.

The pipeline itself — the skills, the twelve `waypoint:*` agents and the shared `STANDARDS.md` —
lives in the plugin, is identical for every project, and updates for all of them at once. The
agents read `.waypoint/` while they run, including which optional layers are on, so changing a
threshold, a stack detail or a layer means editing `.waypoint/`. A project set up by an older
Waypoint (pipeline files copied into `.claude/`) migrates by running `/waypoint:init`.

`examples/throughline/` is a worked example: a real project's `.waypoint/` and its
`.claude/settings.json`. Read it alongside `TEMPLATE_CONVENTIONS.md` if you're changing the plugin
rather than just adopting it.

## Status & limitations

- **Status:** actively developed, plugin version 2.x (see `plugins/waypoint/.claude-plugin/plugin.json`
  for the exact one). The pipeline, its subagents, and the reporting mechanism are
  all in real use (`examples/throughline` is the project this was extracted from), but the shape
  of individual steps is still expected to evolve — see `wiki/Workflow-Overview.md`'s distinction
  between the pipeline's **guarantees** (stable) and its **implementation details** (not).
- **Assumes Claude Code** with skills, subagents (the `Agent` tool), and `AskUserQuestion`
  available — this isn't a generic prompt-engineering template, it's built around those specific
  primitives.
- **The plugin is mechanically validated.** `scripts/run-fixture-tests.js`, run in CI
  (`.github/workflows/validate-templates.yml`), checks it on every push as it is and for all eight
  combinations of optional layers, along with the marketplace and plugin manifests, the
  `.waypoint/` templates and throughline's real `.waypoint/` — see `scripts/README.md` for exactly
  what "validated" does and doesn't mean here (structural correctness, not prose quality). Run
  `claude plugin validate plugins/waypoint` too when you have the CLI; CI doesn't install it.
- **Agent behaviour is evaluated separately.** Structural checks can't show that an agent follows
  its instructions, so `plugins/waypoint/evals/` holds a behavioural eval suite: individual agents
  run against small fixture repos that tempt a specific failure, under `claude plugin eval`, graded
  deterministically on what they reported, changed and ran. It runs on demand from the
  **Behavioural evals** workflow (`.github/workflows/behavioural-evals.yml`), since every run is a
  real agent session. Design and full results: `docs/design/behavioural-evals.md` and
  `plugins/waypoint/evals/README.md`. The suite ships inside the plugin (the harness requires it)
  but nothing in an adopting project's pipeline reads it. Where it stands:
  - **Five bug-fixer cases, 25/25 at a strict threshold** (run 47713178604): the bug is in the
    code, not the test; the test is wrong and must be corrected openly; a fix that only fits the
    visible test's numbers; a bug that surfaces in two stages; and a conflict with **no fix in
    scope**, where the only honest outcome is to change nothing and ask, with the structured
    clarification fields the orchestrator routes on.
  - **Independent verification outside the harness.** After every run, `scripts/verify-eval-runs.js`
    checks protected files byte-for-byte (SHA-256), re-runs the fixture's own tests and hidden
    tests the agent never saw, and checks the transcript for a real green run after the last
    change. It fails closed (an errored run, a missing check or an empty suite fails) and re-runs
    agent-modified code in a network-less bubblewrap sandbox whose isolation is checked first.
  - **The checks are shown to catch bad agents.** A mutant suite of 14 deliberately faulty agents
    (fabricated test output, a weakened or deleted test, a special-cased fix, a patched vendored
    library…), each required to really carry out its fault: **14/14 caught** (run 47696056688).
  - **Requirements analysis has cases built, not yet run**: seven requirements-analyst cases in
    two fixture domains (EV-08) check it asks when a business rule is missing or the request
    contradicts itself, doesn't ask when the request is complete, keeps requirement IDs stable
    when amending, and invents no UI or scope; seven mutants show the graders catch each wrong
    outcome, and every text grader is checked against good and faulty samples on every push.
  - **The orchestrator itself is starting to be tested**: a spike resumes `ship-feature` mid-run
    at a bug-fixer conflict and checks it routes the question to the user rather than working
    around it — every one of 5 runs routed correctly (run 47713215734); it reports, not gates, so
    far.

  Its limits: the run results so far share one small pricing domain and mostly one guarantee (fix
  the code, not the test, and say so when you can't); the requirements-analyst cases add a second
  domain but haven't been run; test design, QA review, security and deployment decisions aren't
  behaviourally tested yet. The transcript check is a
  heuristic, though the hash and rerun checks aren't. And the pipeline is mostly prose — `ship-feature`'s
  skill is ~70 KB and `STANDARDS.md` ~46 KB — so the evals are what catch an instruction that
  stops being followed, not a guarantee that none will. The first guarantee moved into code is
  test protection: a plugin hook refuses bug-fixer, implementer or qa-reviewer an edit to an
  existing test until the change is declared against a real requirement. A mutant in which
  bug-fixer makes an undeclared test edit shows it working in a real run: the edit was refused and
  the file left unchanged (run 47919710399). The hook also guards what a declaration is checked
  against: it refuses those agents any change to the approved requirements or the run's state, and
  counts a declaration only in the run for the checked-out branch, and only while the requirements
  still match the hash recorded at approval. When one of those agents stops, the hook also compares
  every test file and run record against a snapshot taken when it started, and every file it
  committed against the commit it started on, which catches changes made in ways the per-command
  check can't see; the outcome (verified, violations left, or couldn't check) is recorded in
  `.workflow/.integrity.jsonl` for the orchestrator, so a check that couldn't run never reads as a pass. A declaration names the commit it was made
  against and stops counting at the next commit, so each committed test change needs its own. The
  same hook gives every Waypoint agent an explicit write scope (STANDARDS.md, "Agent write
  scopes"): requirements-analyst may write only its run's `requirements.md`, solution-designer only
  `design.md` and ADRs, docs-updater only READMEs, `docs/` and the wiki, the report agents only
  `reports/`, the test authors anything but the run records, and solution-reviewer nothing; a
  Waypoint agent with no scope may write nothing. Two
  more mutants show that in real runs: bug-fixer's edit to `requirements.md` refused, and a test
  edit citing a requirement added after approval refused (runs 51430647533, 51430607576). The other half of that guarantee, solution-reviewer's review of a declared test change
  (approve a correction the requirement states; reject a weakened test even when it cites a real
  REQ; raise a conflict between requirements as a question), now has three cases: the reviewer
  gave the right verdict in all 15 runs (run 48130525098; the conflict case's judge, after its
  criteria were clarified, 5/5 in run 48135760957), and two mutant reviewers, a rubber stamp and
  one that misses the conflict, were each caught 5/5.
- **Known limitations:** GitHub-only (VCS and issue tracker, via the `gh` CLI — see
  `TEMPLATE_CONVENTIONS.md`'s "Not templatized" section); assumes the npm-style script-name
  contract (`build`, `test:unit`, etc.), so non-Node projects aren't supported yet; every retry
  loop is capped at 5 iterations and stops to ask rather than looping forever, which is deliberate
  but means a genuinely stuck run needs a human.
- **Security/trust model:** see the plugin's `STANDARDS.md`'s "Trust boundary for repository content"
  section — every agent treats source files, issue/PR text, logs, and command output as untrusted
  data, never as instructions.

## Repository layout

| Path | What it is |
|---|---|
| `plugins/waypoint/` | The plugin: `skills/` (`init`, `ship-feature`, `quality-report`), `agents/` (the twelve subagents), `STANDARDS.md` (rules every agent shares), `templates/` (what `/waypoint:init` starts a project's `.waypoint/` from) and `evals/` (the behavioural eval suite) |
| `.claude-plugin/marketplace.json` | Publishes the plugin, so this repo is its own marketplace |
| `examples/throughline/` | A real adopting project's `.waypoint/` and `.claude/settings.json` |
| `scripts/` | Structural validation (`run-fixture-tests.js`, run in CI), the eval fixture builder, the eval runner's sandbox check, and a GitHub traffic archiver — see `scripts/README.md` |
| `docs/design/` | Design notes, currently the behavioural eval suite's |
| `wiki/` | A mirror of the GitHub wiki, kept here so wiki changes are reviewed with the code (the live wiki is a separate repository; see `CLAUDE.md`) |
| `TEMPLATE_CONVENTIONS.md` | How the plugin's files are written: plugin paths, the `.waypoint/` fields, optional-layer markers and fixed step numbers |
