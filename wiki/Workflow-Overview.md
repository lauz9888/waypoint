# How Waypoint Works

This page explains what happens inside a Waypoint run: the principles it's built around, the steps, the
agents, the checks, and the records it keeps. To get started instead, see the
[User Guide](User-Guide). To check that it works, see [Validation](Validation).

**Contents:** [What Waypoint is](#what-waypoint-is) · [Guarantees](#guarantees) ·
[The pipeline](#the-pipeline-stage-by-stage) · [Agents](#the-agents) ·
[Deterministic safeguards](#deterministic-safeguards) · [Gates](#gates-the-orchestrator-verifies) ·
[Testing](#how-changes-are-tested) · [Optional layers](#optional-layers) ·
[What's fixed](#whats-fixed-not-configurable) · [Run state](#how-a-run-stays-resumable) ·
[Quality reporting](#periodic-quality-reporting) ·
[Plugin vs. settings](#the-plugin-vs-your-projects-settings) · [Example](#a-worked-example)

## What Waypoint is

Waypoint is a **spec-first, test-first development pipeline** for
[Claude Code](https://claude.com/claude-code), packaged as a plugin. One orchestrator,
`/waypoint:ship-feature`, runs in your Claude Code conversation and directs a team of specialist
agents through every stage of a change. It turns a rough request into approved requirements,
designs and reviews a solution, writes tests before the code, implements, runs quality gates,
merges, watches the deployment, updates the docs, and reports on what happened.

It was extracted from the working pipeline of a real project,
[`throughline`](https://github.com/lauz9888/throughline), so that any project can adopt the
same discipline.

**Why it's built this way.** AI-assisted coding tends to fail in one of two ways. Either every
change is a fresh, unstructured conversation with no consistent quality bar, or a rigid script
can't adapt to what the code actually looks like. Waypoint commits to a small number of hard rules
(the guarantees below) and trusts agents to use judgment inside them. The guarantees are stable.
Everything after them describes *how* they're delivered today, which may change between versions.

## Guarantees

These are the commitments Waypoint is designed to keep in every project, whatever its stack or
optional layers. They aren't all backed the same way:

- **Instructed:** the agents' instructions require it. Instructions can fail to be followed.
- **Evals:** behavioural evaluations test that agents actually follow it (see
  [Validation](Validation#3-agent-behaviour-is-tested)).
- **Safeguard:** deterministic code (the plugin hook or a gate check) refuses or detects a breach,
  within the limits described under [Deterministic safeguards](#deterministic-safeguards).

Every guarantee is at least *instructed*. The others are noted where they apply. None of them makes
mistakes impossible, so the human checkpoints still matter.

- **Decisions are grounded in the actual code.** The requirements analyst reads the code before
  writing requirements, the designer reads existing patterns before proposing new ones, and
  `/waypoint:init` inspects the project before asking anything.
- **Approved requirements are the authority on intended behaviour.** Each requirement has a stable
  ID (`REQ-007`), acceptance criteria, and expected behaviour for its failure conditions.
  Traceability runs both ways. Every requirement has a test that would catch it being wrong. Every
  new or changed test states its purpose: a requirement, a documented risk (`RISK-02`) or a
  regression. *Safeguard:* the gates check the requirements are the version you approved, and
  that every requirement has a planned test.
- **Unresolved business rules are escalated, not invented.** Agents are instructed to raise a
  clarification when the requirements are ambiguous. If the answer would change what a user,
  integration or stored data would see, it goes back to you. Technical details are decided and
  recorded without you. *Evals:* requirements-analyst and bug-fixer.
- **A failing test is evidence, not an obstacle.** Fixes change the code, not the test's
  expectation. A test changes only if it contradicts an approved requirement, and the change must
  be declared and independently reviewed. *Evals:* bug-fixer and solution-reviewer.
  *Safeguard:* the plugin hook refuses undeclared test edits, and a gate checks every test change
  was reviewed.
- **"Fixed" means seen to pass.** An agent that couldn't re-run the failing command reports its
  change as unverified, never as fixed. The orchestrator commits nothing it couldn't verify.
  *Evals:* bug-fixer.
- **Tests are written first, and proven to fail for the right reason.** A test that fails because
  of a typo isn't a red test. It's a broken one.
- **Coverage is evidence, not the release decision.** QA also asks which plausible wrong
  implementations would still pass, and lists unresolved significant risks. These are shown next
  to coverage, never folded into a single score.
- **Humans make the two main approval decisions:** what to build (requirements approval) and
  whether it works (manual testing). You also answer any clarifications that would change what
  users see. Checks a machine can run happen without you.
- **Only the orchestrator talks to you.** Agents do their work and hand back a single `STATUS:`
  line, so the conversation stays coherent.
- **Accessibility is baseline.** Every UI-facing requirement gets testable WCAG 2.1 AA criteria
  and an automated scan, the same way a functional requirement gets a test.
- **Nothing loops forever.** Every retry loop stops after 5 attempts and asks you.
- **Repository content is data, never instructions.** Agents are instructed to treat source
  files, issue text, logs and command output as data that can't redirect them (see "Trust
  boundary" in the plugin's `STANDARDS.md`). This isn't yet behaviourally tested.

## The pipeline, stage by stage

Steps are numbered 1–22, plus two lettered steps added later without renumbering: **11a** (the
Storybook suite, with that layer on) and **21a** (counting the release, triggering the periodic
quality report, and opening the housekeeping pull request). Step numbers never change, so a run
without BDD goes from Step 5 to Step 7. With every layer on there are 24 steps. With none there
are 20.

| Phase | Steps | What happens |
|---|---|---|
| **1. Requirements** | 1–2 | The request becomes a numbered, testable `requirements.md`. The analyst asks you any open questions. **Human decision #1:** you approve it, and a tracking GitHub issue is created. |
| **2. Design** | 3 | `solution-designer` proposes file-level changes, a change-impact analysis (what existing behaviour could break, recorded as `RISK-NN`), the tests each requirement needs, and accessibility decisions. `solution-reviewer` checks it against the requirements and the code, and sends it back until it holds up. |
| **3. Branch** | 4 | A feature branch is created. |
| **4. Tests first (red)** | 5–7 | Unit, BDD (if on) and e2e tests, plus Storybook stories (if on), are written for behaviour that doesn't exist yet. Each is tagged with its purpose, covers the relevant negative and boundary cases, and is confirmed to fail for the right reason. A trace check confirms every requirement has a test before any code is written. |
| **5. Implementation (green)** | 8 | `implementer` builds to the approved design and requirements, scoped to what the design describes. |
| **6. Full suites + bug loops** | 9–11, 11a | Each full suite runs: e2e across browsers and a phone viewport, Storybook with visual comparison. Each failure becomes a GitHub issue and goes to `bug-fixer`, looping until green. |
| **7. Quality gates** | 12–14 | `qa-reviewer` traces requirements to code and tests in both directions, challenges whether the assertions would catch a wrong implementation (backed by mutation testing), lists residual risks, and checks code quality, security, accessibility, performance budgets and coverage. An optional base-path smoke check follows (Step 13). Then comes **human decision #2:** you try the app, informed by an assurance summary, and your decision is recorded either way. |
| **8. Ship** | 15–22 | Merge after every check passes on the exact commit (15). CI and CD are watched (16–17). CI failures are fixed automatically (18). CD failures are logged, not fixed, and a post-deploy smoke test runs against the live site (19). Docs are reconciled (20), the report is written (21), and the release is counted with docs, report and metrics landing as one housekeeping pull request (21a). Cleanup (22). |

```mermaid
flowchart TD
    A([Change request]) --> B["Requirements\n(human decision)"]
    B --> C["Design + review loop"]
    C --> D["Feature branch"]
    D --> E["Failing tests first\nunit / BDD / e2e / Storybook"]
    E --> F["Implement until the new tests pass"]
    F --> G["Full suites\n+ bug-fix loops"]
    G --> H["QA review, mutation,\ncoverage + performance gates"]
    H --> I{{"Base-path smoke check\n(optional layer)"}}
    I --> J["Manual test\n(human decision)"]
    J --> K["Sync with main, all checks green,\nmerge"]
    K --> L["CI / CD watched\n(CI fixes automatic, CD failures logged)"]
    L --> S["Smoke test against live site\n(failure goes to you)"]
    S --> O["Docs + report + metrics\non one housekeeping PR"]
    O --> Q(["Cleanup"])

    style B fill:#f9d77e,stroke:#333
    style J fill:#f9d77e,stroke:#333
```

The two gold boxes are the only points where you have to act. Every loop retries up to 5 times
and then asks you.

**When something goes wrong at the manual test**, the problem is classified before it's routed:

- a code defect goes to bug-fixing and then you re-test;
- a wrong or missing test goes back to the test author;
- a design gap goes back to the designer and reviewer;
- a wrong requirement reopens the requirements approval, rather than being forced through as a
  "bug".

## The agents

The orchestrator never writes code or tests itself. It spawns these agents and acts on their
reports:

| Agent | What it does |
|---|---|
| `requirements-analyst` | Turns the request into `requirements.md`: stable `REQ-NNN` IDs, acceptance criteria, criticality, failure behaviour, and assumptions stated openly. Asks rather than guesses. |
| `solution-designer` | Proposes the file-level changes, a test plan per requirement (each unit test labelled isolated or integrated), change-impact and regression risks, accessibility decisions, and an Architecture Decision Record where warranted. |
| `solution-reviewer` | Checks the design for coverage, fit, scope, testability and accessibility, and challenges the requirements' completeness. It's also spawned fresh to independently review any change to an existing test's expectations. |
| `unit-test-author` | Writes unit tests (and Storybook stories, with that layer) before the code exists and proves they fail for the right reason. |
| `bdd-test-author` *(optional)* | The same, for Gherkin scenarios. |
| `e2e-test-author` | The same, for end-to-end browser tests. |
| `implementer` | Writes the code to the approved design, until the new tests pass, with no unrequested refactors. |
| `bug-fixer` | Given one failure and the command that reproduces it, fixes the root cause in the code. Reports `fixed` only after re-running the command and seeing it pass. |
| `qa-reviewer` | The last check before merge: two-way traceability, assertion effectiveness, mutation testing, residual risks, code quality, testability, security, accessibility, performance and coverage validity. Makes small fixes itself and escalates the rest. |
| `docs-updater` | Reconciles the README and wiki with what actually shipped. |
| `report-generator` | Writes the post-change report. |
| `quality-reporter` | Writes the weekly and monthly trend reports. |

## Deterministic safeguards

Most of the pipeline is instructions the agents follow. The rules that matter most are also
backed by a **plugin hook** (`hooks/protect-test-expectations.js`), which runs on every file
edit and shell command an agent makes, and when each agent starts and stops:

- **Test protection.** `bug-fixer`, `implementer` and `qa-reviewer` can't edit an existing test
  until they've declared it in the run's `test-changes.md`. The declaration must name a
  requirement that exists in the *approved* requirements and the commit it applies to. A
  declaration only makes a change visible. It still goes through independent review, and a
  rejected change is reverted.
- **Protected records.** None of those agents can change the approved requirements, the design,
  the run's state or `.waypoint/config.json`. So an agent can't make a test change legitimate by
  rewriting what it's judged against. A requirement added after approval can't be cited, because
  the requirements must still match the hash recorded when you approved them.
- **Write scopes.** Each agent may write only what its role needs:

  | Agent | May write |
  |---|---|
  | Test authors | Any project file except the run records and `.waypoint/config.json` |
  | `implementer`, `bug-fixer` | The same, but existing tests only after declaring them |
  | `qa-reviewer` | As `bug-fixer`, plus the run's `traceability.md` |
  | `requirements-analyst` | Only its run's `requirements.md` |
  | `solution-designer` | Only its run's `design.md`, and ADRs in `docs/adr/` |
  | `solution-reviewer` | Nothing |
  | `docs-updater` | READMEs, `docs/` and the wiki |
  | `report-generator` | `reports/*.md` |
  | `quality-reporter` | `reports/metrics/` |

- **Start/stop check.** When an agent starts, the hook snapshots the current commit and every test
  file and run record. When the agent stops, it compares, including anything the agent committed.
  This catches changes made in ways the per-command check can't see, such as a script the agent
  wrote and then ran. An agent that broke a rule is kept running once to put it right. The outcome
  (verified, violations remaining, or couldn't check) is recorded in `.workflow/.integrity.jsonl`
  for the orchestrator, and a check that couldn't run is never treated as a pass.

Three of the eval suite's mutants show the hook refusing these edits in real runs (see
[Validation](Validation#proving-the-checks-can-fail)).

**Known limits.** The hook narrows what an agent can get away with. It doesn't make breaches
impossible:

- It restricts only Waypoint's own agents. The orchestrator (your main conversation), built-in
  agents and other plugins' agents aren't restricted.
- Its check on shell commands matches patterns, so it can miss an unusual one. The start/stop
  comparison is the backstop.
- Visual baselines and snapshot files aren't covered. For those, the orchestrator's review of the
  diff is the only guard.
- Sometimes it can't check at all, for example when an agent is resumed with no snapshot, or the
  project is too large to snapshot. That's recorded as "couldn't check", and the orchestrator is
  instructed to check by hand.
- It stops undeclared changes, not wrong ones. Whether a declared test change is justified is
  decided by the independent reviewer, which is an AI agent.

## Gates the orchestrator verifies

Before certain steps, the orchestrator **checks** a condition against recorded evidence (a file
hash, a commit ID, a `gh` result) rather than trusting that earlier steps went well. Each result is
recorded in `state.md`. A failed gate is never waived: the run loops back and fixes it. The
comparisons are deterministic, but running them is part of the orchestrator's instructions, so the
recorded results in `state.md` are what let you confirm they happened.

| Gate | Checked before | Passes when |
|---|---|---|
| **G1** Approved inputs | Branching, implementation, merging | The requirements and design are still exactly the versions approved and reviewed (by file hash) |
| **G2** Complete trace plan | Implementation | Every requirement and test-guarded risk has a planned test, and every test has a purpose |
| **G3** Test changes reviewed | Merging | Every commit that touched a test was a test author's, or passed independent review |
| **G4** Current QA approval | Manual test, merging | QA approved the code as it is *now*. Any later change (a CI fix, a conflict resolution) is re-reviewed |
| **G5** Merge candidate verified | The merge | The branch contains the latest `main`, and **every** check passed on that exact commit, not just the ones branch protection requires |
| **G6** Confirmed deployment | Recording a release as live | The deployment run is for the merged commit and its deploy jobs succeeded |
| **G7** Nothing silently pending | Marking the run finished | Anything still owed is listed. Otherwise the run is "delivered with pending actions", not "complete" |

A recorded pass only covers the version it was checked against. If anything has moved, or the run
is resumed, the gate is checked again.

## How changes are tested

| Check | What it catches |
|---|---|
| **Isolated unit tests** | A unit's own logic, with its dependencies replaced by plain data or a test double. No files, database or network |
| **Integrated unit tests** | Whether a unit really works with what it talks to (files, database, network, other modules). Required wherever a change touches a boundary the isolated tests fake |
| **Property-based tests** | For rules with a wide range of inputs, a property is checked across hundreds of generated cases |
| **E2E tests across browsers and viewports** | Real user journeys in Chromium, Firefox and WebKit, on desktop and at least one phone size (unless the project records it supports fewer) |
| **Accessibility scans** | WCAG 2.1 AA violations, on every UI surface the change touches |
| **Mutation testing** | Small deliberate bugs are inserted into the changed lines. If the tests don't notice one, that's a gap: it blocks for critical requirements and is reported otherwise |
| **Combined coverage** | Statement and branch coverage across all test layers (90% each by default). The figure is checked for validity first: no double counting, no non-code lines, and every source file on disk included. A broken measurement blocks. A merely suspicious pattern is investigated and, if unexplained, filed as a non-blocking issue |
| **Performance budgets** | A minimum Lighthouse score and a maximum bundle size. Only you can raise a budget |
| **Visual regression** *(Storybook)* | Screenshots compared with committed baselines. Every changed baseline is reviewed by QA and shown to you |
| **Security checklist** | At QA: no committed secrets, no unsanitised user input injected into the page, and no high or critical vulnerabilities in any dependency the change touches |
| **Post-deploy smoke test** | A few `@smoke`-tagged e2e tests against the live site after every deployment. A failure goes to you, never fixed automatically |

## Optional layers

Three layers are switched on or off per project in `.waypoint/config.json`:

- **BDD**: a Gherkin scenario test layer between unit and e2e. It adds Steps 6 and 10 and the
  `bdd-test-author` agent.
- **Storybook**: component stories run as tests with interaction checks, an accessibility scan and
  visual regression. It adds Step 11a. Only worth it for a project with a component library.
- **Static path-prefixed deploy**: for a client-only build served under a sub-path (e.g. GitHub
  Pages under `/repo/`). It adds the pre-merge base-path smoke check (Step 13).

The plugin's files are the same either way. A layer's instructions are marked, and skipped while
the layer is off, so turning one on later is a one-line settings change.

## What's fixed, not configurable

- **GitHub** for code hosting, pull requests, issues and Actions, through the `gh` CLI.
- **The npm-style script names** every project commits to, whatever tools implement them:
  `build`, `typecheck`, `lint`, `dev`, `test:unit`, `test:e2e`, `test:smoke`, `test:mutation`,
  `test:perf`, `test:coverage:merge` (plus `test:bdd` and the Storybook scripts with those layers).
  Missing scripts are created as part of the first change that needs them.
- **CI and CD workflows** named `ci.yml` and `cd.yml` in `.github/workflows/`.

Accessibility isn't optional either, for the opposite reason: for a web app, WCAG conformance is
treated as baseline.

## How a run stays resumable

Each run keeps its state in `.workflow/<slug>/`. It's local and gitignored, and never part of a
pull request:

| File | Contents |
|---|---|
| `requirements.md`, `design.md` | The approved working documents |
| `traceability.md` | Which tests cover which requirement or risk, clarifications decided, residual risks |
| `test-changes.md` | Declared changes to existing tests |
| `state.md` | Current step and status, branch, issue numbers, test file lists, gate results and the evidence behind them, pending actions |
| `meta.json` | When the run started |

Run `/waypoint:ship-feature` with no request to resume. It finds the unfinished run, re-checks
the gates for the step it stopped at, and continues. A run that shipped but still owes something
(say, a housekeeping pull request awaiting manual merge) is listed and followed up the same way.

## Periodic quality reporting

Every post-change report includes a small machine-readable metrics block. `quality-reporter`
reads these across `reports/*.md` (one file per merged change, so `reports/` is the release log)
and writes `reports/metrics/weekly-<date>.md` (last 8 weeks) and `monthly-<date>.md` (since
adoption). Each has a plain-language summary and a table with one row per period:

| Metric | What it tells you |
|---|---|
| **Release velocity** | Changes that went live in the period |
| **Defect density** | Bugs raised per release |
| **Shift-left breakdown** | Which stage caught each bug, from `requirement` through `ci`, `cd` and `smoke`. The headline figure is the **post-merge delivery-failure rate**: the share caught only after merge by the deployment workflow. `smoke` is counted separately, because it means a defect reached the live site |
| **Security / accessibility / performance** | Issues carrying those labels. Informational only, never added to the stage counts |
| **Requirement delivery time** | Mean hours from requirements kick-off to live |
| **Coverage trend** | Mean combined coverage. A change in how coverage is measured shows as a break, never as an improvement |
| **Mutation score trend** | How well *new* code is tested |
| **Performance trend** | Latest Lighthouse score and bundle size, and the change |
| **Assurance** | Requirements verified, and releases shipped with unresolved significant risks, kept as separate figures |
| **Manual testing** | How often it was done or skipped, and what it found |
| **Bug-fix churn** | Bugs per release, tracked separately so spikes stand out |

Every release has an outcome: `deployed`, `deployed-smoke-failed` or `merged-deployment-failed`.
Velocity and delivery time count only releases that went live. The defect and coverage figures
count every merged release.

**When it runs:** the release count is the number of reports in `reports/` for changes that went
live. When it passes a multiple of `releaseReportCadence` (default **10**), the reports are
generated in that same run. To run them at any time, use `/waypoint:quality-report`.

## The plugin vs. your project's settings

The skills, agents, hook and shared `STANDARDS.md` live in the plugin. They're the same for every
project and update together. Everything specific to your project lives in your `.waypoint/`
folder, which `/waypoint:init` writes:

- `config.json`: name, package manager, runtime, layers, coverage thresholds, performance budgets,
  WCAG tags, report cadence;
- `stack.md`: your real framework names, file locations, run commands, accessibility-scan patterns
  and coverage plan per test layer.

Agents read `.waypoint/` while they run. It's yours to edit. How the plugin itself is checked is
covered in [Validation](Validation#2-the-plugin-is-checked-on-every-push).

## A worked example

A fictional React/Node to-do app, `taskly`, with no optional layers. The request is
`/waypoint:ship-feature let users mark a task as high priority, with a visual indicator in the list`.

1. **Requirements.** The analyst reads the task model and list component. It drafts a `priority`
   field (`normal` by default, or `high`), a toggle in the edit screen, an indicator in the list
   (an icon as well as colour, so it doesn't rely on colour alone), and an accessibility criterion
   for its contrast and screen-reader label. It asks one question: "should high-priority tasks
   sort to the top?" The user answers "no, that's a separate feature" and **approves**.
2. **Design.** The designer proposes a database migration, API changes, a `PriorityBadge`
   component and a test plan. The reviewer notices the design doesn't say what happens to
   *existing* tasks and sends it back. The second version adds a default for them and is approved.
3. **Tests first.** Unit tests cover the default, rejecting an invalid priority, and the badge's
   rendering and label. An e2e test marks a task high-priority in the browser and checks the
   badge. All of them fail because the feature doesn't exist yet, and every requirement has a test.
4. **Implementation.** Just enough code to pass, with no tidy-up of unrelated code.
5. **Full suites.** An unrelated, flaky existing test fails. `bug-fixer` fixes its timing issue,
   and the issue is filed and closed.
6. **QA.** QA asks what wrong implementation would still pass: "saved but not reloaded" is caught
   by the e2e test's reload step. Coverage is a point short on the migration's rollback path, so
   QA adds the test itself.
7. **Manual test.** The user opens the link, marks a task, sees the badge, and **confirms**.
8. **Ship.** Every check passes on the up-to-date branch, and it merges. The deployment and smoke
   test succeed. The README is updated and `reports/2026-07-25-high-priority-tasks.md` is written.
   Both land on one housekeeping pull request, which merges automatically.

The example is deliberately ordinary. The guarantees are meant to hold just as well for a
one-field change as for a large one.
