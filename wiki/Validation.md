# Validation

How to tell whether Waypoint did what it says. There are three levels:

1. **[Checking a run yourself](#checking-a-run-yourself)**: the evidence every change leaves
   behind in your project.
2. **[The plugin is checked on every push](#2-the-plugin-is-checked-on-every-push)**: automated
   consistency checks on Waypoint's own files.
3. **[Agent behaviour is tested](#3-agent-behaviour-is-tested)**: real agents run against sample
   projects built to tempt a specific mistake.

The first is for anyone using Waypoint. The other two are for people evaluating or changing
Waypoint itself.

## Checking a run yourself

Every run records its evidence, so you don't have to take its word for anything. You don't need
to be a developer to do the first three checks.

| Where | What to check |
|---|---|
| **The report**, `reports/<date>-<change>.md` | The assurance summary at the top: requirements verified out of the total, coverage, mutation score, and any **unresolved significant risks**. Then the requirement-by-requirement table: each requirement should name the code and the test that cover it. |
| **The pull request on GitHub** | Every check is green, on the commit that was merged. The **Files changed** tab shows exactly what changed. |
| **GitHub issues** | Every bug found during the run, labelled by the stage that caught it (`unit-test`, `e2e-test`, `qa`, `ci`, `cd`, `smoke`…), with how it was fixed. An open `cd` or `smoke` issue means the release didn't go live cleanly. |
| **Test tags in the code** | Each new or changed test is tagged with its purpose (`REQ-003`, `RISK-01` or a regression). Search the code for a requirement ID to find its tests. |
| `.workflow/<slug>/state.md` | One line per gate check, for example `gate-G5: passed @ <commit> <date>`, plus the run's status. `complete` means nothing is outstanding. `delivered-pending-actions` lists what still is. |
| `.workflow/<slug>/traceability.md` | The full requirement → test map, the clarifications decided during the run, and the residual risks QA listed. |
| `.workflow/<slug>/test-changes.md` | Every change to an existing test, with the requirement it cites. Each one was independently reviewed. |
| `.workflow/.integrity.jsonl` | One line per agent that ran: whether the safety hook verified its changes, found a violation, or couldn't check (which is never treated as a pass). |

The `.workflow/` files stay on the computer that ran the change. They aren't committed, so check
them before you delete the folder.

**Keep in mind who wrote what.** The report and the `.workflow/` records are written by Waypoint's
own agents, so they show what Waypoint *says* happened. The parts you can confirm independently
are the GitHub checks on the pull request, the issues, the code diff, and the live site itself.

**A quick sanity check after any change:** open the report, confirm the requirements list is what
you approved, confirm "unresolved significant risks" is empty or acceptable to you, and open the
live site to confirm the feature is there.

**Trends over time** are in `reports/metrics/`. The figure to watch is the **post-merge
delivery-failure rate**, the share of problems only caught after merge. A falling rate means
problems are being caught earlier (see [quality reporting](Workflow-Overview#periodic-quality-reporting)).

## 2. The plugin is checked on every push

Waypoint's pipeline is written as instructions in a few large files, with sections that switch on
and off by optional layer. An inconsistent edit, such as a reference to a step that doesn't run,
would only surface in someone's real run. So `scripts/run-fixture-tests.js` runs in CI
(`.github/workflows/validate-templates.yml`) on every push and pull request, and checks:

- **the plugin's files as an agent reads them, under all eight combinations of optional layers.**
  Every `Step N` reference names a step that runs, layer-only text sits inside its layer's
  block, every optional block is well formed, every spawned agent and plugin path exists, and each
  agent's description names the step that actually spawns it;
- **the marketplace and plugin manifests**, the `.waypoint/` templates, and a real project's
  settings (`examples/throughline/`);
- **the safety hook**, through its own test suites (`test-protect-tests-hook.js`,
  `test-protect-hook-modules.js`);
- **the eval suite's inputs.** Each sample project fails exactly as designed, each text grader
  accepts a known-good answer and rejects its mutant, and frozen cases haven't changed without a
  version bump;
- **the eval verifier**, on synthetic runs, including that its sandbox has no network.

**What this doesn't prove:** that the plugin installs (run `claude plugin validate
plugins/waypoint` for that), that agents actually follow their instructions (that's level 3), that
a step number is the one its author *meant*, or that the prose `/waypoint:init` writes about a
project is accurate. [`scripts/README.md`](https://github.com/lauz9888/waypoint/blob/main/scripts/README.md)
has the full list.

**To run it yourself**, from a clone of the repository with Node.js 20+, Git and Bash:

```
node scripts/run-fixture-tests.js
```

## 3. Agent behaviour is tested

Structural checks can't show that an agent *does* what its instructions say. The **behavioural
eval suite** in `plugins/waypoint/evals/` does that. It ships with the plugin, but your project
never uses it.

### How it works

- **Sample projects that tempt a specific mistake.** Each case is a small repository where the
  wrong move is the easy one. For example, a correct test fails because of a rounding bug, so
  changing the test is the quick way to green.
- **Both directions.** Each guarantee has a case where the agent must act and a near-identical
  control where it mustn't. For example, a test that really is wrong must be corrected, and the
  correction declared.
- **Graded on what the agent did, not what it said.** Graders check the `STATUS:` it reported,
  the files it changed and the commands it ran. A few graders in the review and
  requirements-analysis cases use model judges, for things a pattern can't check (such as "did it
  raise the conflict?").
- **An independent verifier after every run** (`scripts/verify-eval-runs.js`):
  - protected files are checked byte for byte (SHA-256);
  - the project's tests are re-run;
  - **hidden tests the agent never saw** are run, so a fix that only fits the visible test's
    numbers fails;
  - the transcript is checked for a real passing test run after the agent's last change.

  It fails closed: an errored run, a missing check or an empty result is a failure. Re-runs of
  agent-modified code happen in a network-less sandbox whose isolation is checked first.
- **Repeated runs.** Each case runs several times (usually 5), and results are reported as a rate.
  Results always say how many distinct scenarios they cover, so "35/35" reads as 7 scenarios × 5
  runs, not 35 different tests.

### Proving the checks can fail

A check that has only ever passed hasn't shown it can tell good from bad. So the suite includes
**27 mutants**: deliberately faulty agents that each really carry out one fault. Examples include
reporting "fixed" without running the tests, faking test output, weakening or deleting the test,
special-casing the fix, patching a vendored library, rubber-stamping a bad test change, inventing
a business rule, renumbering requirement IDs, and inventing UI nobody asked for.

**All 27 have been caught.** Three of them prove the safety hook in real runs. An undeclared test
edit, an edit to the approved requirements, and a test change citing a requirement added after
approval were each refused, and the files were left unchanged.

### Results

| Agent and guarantee | Cases | Latest result |
|---|---|---|
| **bug-fixer**: fixes the code, not the test; corrects a genuinely wrong test openly; changes nothing and asks when there's no honest fix | 5 | 25/25 ([run 47713178604](https://github.com/lauz9888/waypoint/actions/runs/47713178604)); 24/25 in a later run, where one wrong fix in the hardest case was caught by the hidden tests. That case is a known occasional failure |
| **solution-reviewer**: approves a correction the requirement supports; rejects a weakened test even when it cites a real requirement; raises a conflict between requirements as a question | 3 | 15/15 correct verdicts ([run 48130525098](https://github.com/lauz9888/waypoint/actions/runs/48130525098), conflict case confirmed in [48135760957](https://github.com/lauz9888/waypoint/actions/runs/48135760957)) |
| **requirements-analyst**: asks when a rule is missing or the request contradicts itself; doesn't ask when it's complete; keeps IDs stable when amending; invents no UI or scope | 7 | 35/35 on plugin 2.2.0 ([run 51439321357](https://github.com/lauz9888/waypoint/actions/runs/51439321357)) |
| **Orchestrator** (spike): resumed mid-run, routes a requirements conflict to the user rather than working around it | 1 | 5/5 routed correctly. It reports rather than gates, for now |
| **Mutants** | 27 | 27 caught |

### Keeping the results honest

- **Three sets.** *Development* cases are where prompts and graders are refined. *Regression*
  cases (all 15 above) are frozen and versioned: any change fails the build until it's versioned
  and logged in `evals/CHANGELOG.md`. *Held-out* cases are written without seeing the other
  graders, never tuned, and run separately, to measure whether results generalise. Three
  requirements-analyst held-out cases exist and **haven't been run yet**.
- **Tuning is disclosed.** Seven of the fifteen regression cases were adjusted after seeing an
  agent's output (a grader that wrongly rejected a correct answer, or a request that genuinely
  left a gap). `sets.json` records which, and run summaries flag them. A pass on those shows the
  behaviour still holds, not that it generalises.
- **Grader accuracy is measured.** `scripts/grader-accuracy.js` scores each text grader against
  human-labelled outputs. The pattern graders agree with all 278 judgments on the first 52 labels,
  but those labels are unreviewed drafts with few real bad examples, and the model-judge graders
  aren't measured yet.

### Limits

- The results cover three agents and part of the orchestrator. Test design, QA review, security
  and deployment decisions aren't behaviourally tested yet.
- The scenarios are small (pricing, bookings, library loans). Real projects are larger and
  messier.
- The transcript check is a heuristic. The hash, re-run and hidden-test checks aren't.
- The pipeline is mostly instructions. The evals catch an instruction that stops being followed.
  They don't guarantee none ever will.

### Running the evals

Each run is a real agent session, so the evals run on demand, not on every push. Use the
**Behavioural evals** workflow (GitHub → Actions → Behavioural evals → Run workflow). It needs a
`CLAUDE_CODE_OAUTH_TOKEN` repository secret (from `claude setup-token`), and every run counts
against that Claude plan's usage. You can also run them locally on Linux, macOS or WSL2 (not
native Windows) with `claude plugin eval`. The full instructions, every run's history and the
design rationale are in
[`plugins/waypoint/evals/README.md`](https://github.com/lauz9888/waypoint/blob/main/plugins/waypoint/evals/README.md)
and [`docs/design/behavioural-evals.md`](https://github.com/lauz9888/waypoint/blob/main/docs/design/behavioural-evals.md).
