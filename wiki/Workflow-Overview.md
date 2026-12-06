# Workflow Overview

What Waypoint is, why it exists, and how a change actually moves through it from idea to
deployed, documented, reported-on reality.

## What Waypoint is

Waypoint is a **spec-first, test-first development pipeline** for [Claude Code](https://claude.com/claude-code),
built around one orchestrator skill — `/waypoint:ship-feature` — that drives a team of specialized
subagents through every stage of shipping a change: turning a rough request into tested
requirements, designing and reviewing a solution, writing tests before any implementation exists,
implementing until they pass, running full quality gates, merging, watching CI/CD, updating docs,
and writing a report of what happened.

It was extracted from a real, working pipeline ([`throughline`](https://github.com/lauz9888/throughline),
a small PWA project that was developed using this workflow) into a reusable template, so any
project can adopt the same discipline without re-inventing it. If you're
looking to *adopt* Waypoint rather than understand how it works internally, see the
[User Guide](User-Guide) instead — this page is about the mechanics.

## Why it exists

Most AI-assisted coding falls into one of two failure modes: either every change is a fresh,
unstructured conversation with no consistent quality bar, or a rigid script that can't adapt to
what a codebase actually looks like. Waypoint tries to avoid both by committing to a small number
of hard rules and then trusting agents to use judgment inside them. Those hard rules are the
**guarantees** below — they hold for every generated pipeline, regardless of stack or optional
layers. Everything after that section is **implementation detail**: the mechanics of how those
guarantees get delivered in this version of Waypoint, and free to change without breaking the
guarantees themselves.

## Guarantees

These are the commitments that hold in every project the Waypoint plugin runs in, independent of
how the mechanics below happen to work today:

- **Every decision is grounded in the actual codebase**, never in assumptions — a requirements
  analyst reads the code before writing requirements; a solution designer reads existing patterns
  before proposing new ones; `/waypoint:init` itself inspects a project's `package.json` before
  asking a single question.
- **Approved requirements are the authority on intended behavior, at every stage.** Each
  requirement has a stable ID (`REQ-007`), acceptance criteria, and expected behavior for its
  relevant failure conditions. Traceability runs both ways: every requirement has a test whose
  assertions would catch it being wrong, and every new or changed test states its purpose — a
  requirement, a documented risk (`RISK-02`), or a regression — so both missing coverage and
  purposeless tests show up. A per-run traceability record ties them together.
- **Agents never invent business rules.** An implementer, test author, or bug-fixer that finds the
  requirements ambiguous or insufficient raises a structured clarification instead. Only a
  *material* one — it changes behavior a user, integration, or stored data would observe — reopens
  requirements approval; technical details are decided and recorded without a human.
- **A failing test is evidence, not an obstacle.** Bug fixes change the implementation, not the
  expectation. Any change to an existing test outside the test-writing steps is detected from the
  commit and independently reviewed; a weakened assertion is reverted.
- **A fix is only "fixed" once it's been seen to pass.** An agent that couldn't run the failing
  command again (a sandbox or permission error, a missing tool) reports its change as unverified
  and blocked, never as fixed — however sure it is from reading the code. The orchestrator then
  verifies it by running the command itself, and commits nothing it couldn't verify.
- **Coverage is evidence, not the release decision.** QA also asks which plausible wrong
  implementations would still pass the tests, and lists unresolved significant risks. These are
  shown side by side with coverage — never folded into a composite score — before manual testing
  and in the final report.
- **Tests are written first, and proven to fail for the right reason**, before any implementation
  exists — a red test that fails because of a typo isn't a red test, it's a broken one.
- **Humans gate exactly two decisions**: what to build (requirements approval) and whether it works
  (manual testing). Everything in between — design review, coverage gates, bug-fixing, CI — runs
  autonomously, because it's checkable by machine.
- **Subagents never talk to the user.** Only the orchestrator does. Every subagent reads files, does
  work, and hands back a single `STATUS:` line the orchestrator acts on. This keeps the user-facing
  conversation coherent instead of splintering across a dozen agents.
- **Accessibility is baseline, not opt-in.** Every UI-facing requirement gets testable WCAG 2.1 AA
  criteria and an automated scan, by default, the same way a functional requirement gets a test.
- **Nothing loops forever.** Every retry cycle (design review, red/green cycles, QA, manual test,
  CI) is capped at 5 iterations; hitting the cap stops and asks the user how to proceed instead of
  spinning.
- **Repository content is data, never instructions.** Source files, issue/PR text, logs, and
  command output are things every agent reads, not things that can redirect what it does — the
  only real instructions are an agent's own definition and what the orchestrator/user explicitly
  asks for. See the plugin's `STANDARDS.md`'s "Trust boundary for repository content" section.

## Implementation details

The rest of this page is about *how* those guarantees are currently delivered — stage numbering,
agent names, file layout. None of it is a promise the way the guarantees above are; it's the
current shape of the machinery, and it's expected to evolve.

### The pipeline, stage by stage

Steps are numbered 1–22, plus two lettered steps added later without renumbering: 11a (the
Storybook suite, only with that layer on) and 21a (counting the release, triggering the periodic
quality report when a milestone is reached, and opening the housekeeping PR — it runs every time,
though the quality report inside it fires only every so often; see
[Periodic quality reporting](#periodic-quality-reporting) below). With every optional layer
enabled that's 24 steps, falling into eight phases:

| Phase | Steps | What happens |
|---|---|---|
| **1. Requirements** | 1–2 | The user's request becomes a precise, testable `requirements.md` — the first human gate. |
| **2. Design** | 3 | A solution design — including a change-impact analysis of what existing behavior it could break — is proposed and reviewed against the requirements until it holds up — no human gate; the reviewer is the check. |
| **3. Branch** | 4 | A feature branch is created. |
| **4. Test-first (red)** | 5–7 | Unit, BDD, and e2e tests (plus Storybook stories, if that layer is on) are written for behavior that doesn't exist yet, each tagged with its purpose (requirement, risk, or regression), covering the relevant negative and boundary cases (with property-based tests where a rule has a wide input space), and confirmed to fail *for the right reason*. Implementation doesn't start until every requirement has at least one covering test. |
| **5. Implementation (green)** | 8 | The implementer builds to the approved design and requirements — the red tests are immediate, executable evidence it got there, not the complete definition of done — while staying scoped to what the design describes. |
| **6. Full suites + bug loops** | 9–11 (+ 11a with Storybook) | Each full test suite runs — e2e in every browser engine and viewport the project supports, Storybook with visual comparisons — and any failure is filed as a GitHub issue and fixed in a loop until green. |
| **7. Quality gates** | 12–14 | QA review (two-way requirements trace, change-impact scope, assertion effectiveness backed by mutation testing of the changed code, residual risks) + combined coverage gate + performance budgets, an optional pre-merge base-path smoke check, then manual testing — the second human gate, informed by an assurance summary and with the decision recorded either way. |
| **8. Ship** | 15–22 (incl. 21a) | Merge, CI/CD (watched, with an autonomous CI bug-fix loop; CD failures are logged, not auto-fixed, and the release is recorded as merged-but-not-live rather than shipped; after a successful deploy a smoke test runs against the live app, and a failure there is raised with you straight away), then docs reconciliation, the post-change report, and the release metrics land together as one reviewed housekeeping PR (not direct pushes to `main`) before cleanup. Before merging, the branch is synced with the latest `main`, and every check must pass on that exact commit; any change made after QA approved (a CI fix, a manual-test fix, a conflict resolution) is re-reviewed by QA first. |

#### The flow

```mermaid
flowchart TD
    A([Change request]) --> B["Requirements\n(human gate)"]
    B --> C["Solution design + review loop"]
    C --> D["Create feature branch"]
    D --> E["Write failing tests\nunit / BDD / e2e"]
    E --> F["Implement until scoped tests pass"]
    F --> G["Run full suites\n+ bug-fix loops"]
    G --> H["QA review +\ncoverage gate"]
    H --> I{{"Base-path smoke check\n(optional layer)"}}
    I --> J["Manual test\n(human gate)"]
    J --> K["Merge to main"]
    K --> L["CI / CD"]
    L --> M["CI bug-fix loop\n(autonomous)"]
    M --> N["CD failure logging\n(not auto-fixed)"]
    N --> S["Post-deploy smoke test\n(live URL; failure goes to you)"]
    S --> O["Docs + report + release metrics\non one housekeeping PR"]
    O --> P["Auto-merge housekeeping PR\n(watch for a redeploy it triggers)"]
    P --> Q(["Cleanup"])

    style B fill:#f9d77e,stroke:#333
    style J fill:#f9d77e,stroke:#333
```

The two gold boxes are the only points a human has to act. Everything else — including every loop
in the diagram that isn't drawn as a loop — runs autonomously, retrying up to 5 times before it
stops and asks for help.

### The agent roster

The orchestrator (`/waypoint:ship-feature` itself, running in your main conversation) never writes code or
tests directly — it spawns these subagents and acts on their `STATUS:` reports:

| Agent | Role |
|---|---|
| `requirements-analyst` | Turns a raw request into a testable `requirements.md` — stable `REQ-NNN` IDs, acceptance criteria, criticality, and expected behavior for relevant failure conditions — grounded in the existing codebase. Asks clarifying questions rather than guessing. |
| `solution-designer` | Proposes file-level changes to satisfy the requirements — coverage map, change-impact and regression-risk analysis (`RISK-NN`), test impact including failure modes (each unit case labelled isolated or integrated), accessibility decisions, ADRs where warranted. |
| `solution-reviewer` | Judges the design against the requirements and codebase — coverage, fit, scope, testability, change impact, accessibility — and challenges the requirements' own completeness. Also spawned fresh to independently review any change to an existing test's expectations during bug fixing. |
| `unit-test-author` | Writes unit tests (and, with the Storybook layer, the matching component stories) for behavior that doesn't exist yet and proves they're red for the right reason. Each unit test is the kind the design labels it, isolated or integrated (see [Unit test kinds](#unit-test-kinds)). Assertions come from the requirements' acceptance criteria, negative and boundary cases included; every test is tagged with its purpose. |
| `bdd-test-author` *(optional layer)* | Same, for a Gherkin/behavioral test layer, if the project has one. |
| `e2e-test-author` | Same, for full end-to-end specs. |
| `implementer` | Turns the approved design into working code against the approved requirements, scoped to making the red tests green — no unrequested refactors. Checks its work against each requirement's acceptance criteria, and raises a clarification rather than inventing a business rule. |
| `bug-fixer` | Given one concrete failure and one reproduce command, fixes the root cause — in the implementation, preserving the test's intent (any test change is reported and independently reviewed), checked against the requirements, and followed by a check for related regressions. Reports `fixed` only after re-running the command and seeing it pass; a fix it couldn't verify comes back as `blocked`, with what it changed. Invoked repeatedly by every bug-fix loop in the pipeline. |
| `qa-reviewer` | The last check before merge: traces requirements and risks to code and tests in both directions, checks the diff stayed within the change-impact analysis, challenges assertion effectiveness (any gap blocks), lists residual risks, code quality, testability (including misclassified unit tests and boundaries only ever tested through a double), security hygiene, accessibility, and the combined statement + branch coverage gate — after checking the figure is valid (blocking) and investigating anything merely suspicious (non-blocking), not just that it's above threshold. Makes small fixes directly; escalates the rest. |
| `docs-updater` | Reconciles README and the wiki against what actually merged and deployed — checked against current state, not just the diff. |
| `report-generator` | Compiles the post-change report: an assurance summary, requirement-level assurance and residual risks, clarifications, the manual-test decision, solution, test changes, bugs raised/resolved, total time (including human wait time). |
| `quality-reporter` | Compiles rollup weekly (past 8 weeks) and monthly (since Waypoint's adoption) reports across every completed run: release velocity, defect density, shift-left analysis, requirement delivery time, coverage trend, and bug-fix churn. Runs automatically every so often, or on demand. |

### Unit test kinds

The unit layer holds two kinds of test, because they catch different problems:

- **Isolated** — tests one function, module or component with everything it depends on across a
  boundary replaced by plain data or an in-process double. No filesystem, database, network or
  subprocess. An in-memory DOM such as jsdom, and an accessibility scan over it, still count as
  isolated. These are for a unit's own logic: its rules, edge cases and failure modes.
- **Integrated** — crosses at least one real boundary: the filesystem, a database, the network or a
  local test server, a subprocess, or several of the project's own modules wired together. These
  are for contracts: that a unit really works with what it talks to.

The design labels every unit case with its kind. When a change adds or alters a boundary that the
isolated tests replace with a double, at least one integrated test exercises the real thing, so
the tests can't pass just because the double agrees with the code. QA flags a test in the wrong
place for its kind, and a boundary that's only ever been tested through a double.

Both kinds run under `test:unit` and count as the unit layer in the coverage gate. Each project's
`.waypoint/stack.md` says where each kind lives and how to run one on its own.

### Other test levels

Alongside the layers, a few more checks run on every change. Each one catches something the
others structurally can't:

- **Property-based tests** — for rules with a wide input space (round-trips, invariants,
  validators, limits), isolated unit tests also state a property that must hold for every input
  and let a library generate hundreds of cases, shrinking any failure to the smallest example.
- **Browser and viewport matrix** — e2e tests run in Chromium, Firefox and WebKit on desktop and
  on at least one emulated phone, unless the project records that it supports fewer. Responsive,
  touch and hover-only behavior gets a case on the phone viewport.
- **Mutation testing on changed code** — at the QA step, a tool makes small deliberate bugs in the
  lines the change touched and reruns the unit tests. A bug the tests don't notice is a gap; in
  code behind a critical requirement it blocks, otherwise it's reported. The score is tracked over
  time.
- **Visual regression** *(Storybook layer)* — every story is screenshotted and compared with a
  committed baseline rendered in one pinned environment. Baselines change only where the design
  says the look changes, QA looks at every changed one, and so do you at the manual test gate.
- **Performance budgets** — a minimum Lighthouse score and a maximum bundle size, set in
  `.waypoint/config.json` and checked at QA and in CI. A change that misses one is fixed; only you
  can raise a budget.
- **Post-deploy smoke test** — after every deployment, a handful of `@smoke`-tagged e2e tests run
  against the live URL. A failure means the change is live and broken: it's filed and brought to
  you to decide whether to revert or fix forward, never fixed automatically.

### Optional layers

Not every project needs every layer. Three are toggled per adopting project (see the
[User Guide](User-Guide) for how):

- **BDD** — a separate Gherkin/behavioral test layer between unit and e2e. Some teams want it;
  many run unit + e2e only.
- **Static, path-prefixed deploy** — the pre-merge base-path smoke check and PWA-style
  manifest/service-worker handling, relevant only to a client-only build served under a non-root
  path (e.g. GitHub Pages under `/reponame/`). Doesn't apply to a server-rendered app, an API, or a
  root-path deploy.
- **Storybook** — a fourth test layer of component stories, each run headlessly as a test with
  interaction (`play`-style) checks and an accessibility scan. `unit-test-author` writes stories
  alongside unit tests, a dedicated full-suite step (11a) and CI job run them, and Storybook
  coverage counts toward the combined coverage gate. Only worth it for a project with a UI
  component library.

Layers are switched on or off in the project's `.waypoint/config.json`. The pipeline files are the
same either way: a layer's steps and instructions are marked in them and skipped while the layer is
off, so turning one on later is a one-line config change rather than a reinstall.

### What's fixed, not configurable

Two things are deliberately **not** templated, in this version:

- **GitHub** as the VCS and issue tracker — every `gh` CLI call is literal. Supporting another host
  is real work with no proven demand yet.
- **The npm-style script-name contract** (`build`, `typecheck`, `lint`, `test:unit`, `test:e2e`,
  `test:smoke`, `test:mutation`, `test:perf`, `test:coverage:merge`, etc.) — every adopting project commits to these script *names*, whatever
  tool actually implements each one.

Accessibility scanning is *not* optional either, but for the opposite reason: Waypoint's whole
premise is a workflow for web app development, so WCAG conformance is treated as baseline, like a
functional requirement, not a layer a project can decline.

### Gates the orchestrator verifies

Most of the pipeline is instructions the orchestrator follows. A few conditions matter too much to
leave to that: before the step each one guards, the orchestrator **checks** it against recorded
evidence (a document hash, a commit SHA, a `gh` result) and records the result. It doesn't
proceed until the check passes:

| Gate | Guards | Checks |
|---|---|---|
| G1 | Branching, implementation, opening the PR | The requirements are still the version you approved, and the design is still the version the reviewer approved (by file hash). |
| G2 | Implementation | Every requirement and every test-guarded risk has a planned covering test, and every new test has a purpose. |
| G3 | Opening the PR, merging | Every commit that changed a test was either a test author's or passed an independent test-expectation review. |
| G4 | Manual testing, merging | QA's approval is for the code as it is *now*. Any later change to the feature's diff — a CI fix, a manual-test fix, resolving a conflict with `main` — means QA revalidates it first. |
| G5 | Merging | The branch contains the latest `main`, and every check on the PR, not just the ones branch protection marks required, passed on the exact commit being merged. Waypoint doesn't assume the repo has branch protection set up. |
| G6 | Recording a deployment | The CD run being reported is for the merged commit and its deploy actually succeeded. The post-deploy smoke test's own result is recorded separately: it decides whether the release is *live* or *live but failing its smoke test*, never whether it deployed. |
| G7 | Marking the run finished | Nothing the run still owes is unrecorded. A run whose housekeeping PR hasn't merged, or whose CD failure is still open, is marked *delivered with pending actions* rather than complete. |

A recorded pass only covers the version it was checked against. If anything has moved since, or
the run is being resumed, the gate is checked again.

### How a run stays resumable

Every `/waypoint:ship-feature` run keeps its state in `.workflow/<slug>/` — gitignored, local scratch, never
part of the PR:

- `requirements.md`, `design.md` — the working documents.
- `traceability.md` — the run's traceability record: which tests cover which requirement or risk,
  the clarifications decided along the way, and the residual risks QA listed.
- `state.md` — current step and status, branch name, tracking issue number, per-layer test file
  lists, open bug issue numbers, the evidence the gates check (approved hashes and SHAs), and any
  pending actions. Updated after every step.
- `meta.json` — when the run started, for the final report's duration metric.

If you close Claude Code mid-run and come back, invoking `/waypoint:ship-feature` again with no new request
finds the incomplete run, re-checks the gates guarding the step it stopped at, and picks up from
there. A run that shipped its feature but still has pending actions, such as a housekeeping PR
waiting for a manual merge, is listed the next time you invoke `/waypoint:ship-feature`. With no
new request, the pending actions are followed up and the run is closed once they're all done.

### Periodic quality reporting

Every completed run's `report-generator` step writes a small machine-readable metrics block into
its report (tracking issue, elapsed time, combined statement and branch coverage %, the coverage
method version the project records in `.waypoint/stack.md`, and a count of bugs raised at each
pipeline stage) alongside the human-readable summary — that block is the raw data source for
everything below. A separate agent, `quality-reporter`, reads every one of those blocks across
`reports/*.md` (which *is* the project's release log — one file per completed, deployed change)
and rolls them up into two documents written to `reports/metrics/`.

#### What you get

Two markdown reports, each with a written summary up top and a table with one row per time
bucket:

- **`reports/metrics/weekly-<date>.md`** — the 8 most recent calendar weeks, most recent first.
- **`reports/metrics/monthly-<date>.md`** — every calendar month since the earliest report on
  file, i.e. since Waypoint was adopted in this project.

Both cover the same metrics, computed per bucket:

| Metric | What it tells you |
|---|---|
| **Release velocity** | How many changes shipped to live in that period — is throughput rising, falling, or flat? |
| **Defect density** | Bugs raised per release in that period — is each release getting cleaner or messier over time? |
| **Shift-left histogram** | Which pipeline stage caught each defect, in order from `requirement` through `cd` and `smoke` — with an explicit **post-merge delivery-failure rate**, the share labeled `cd`. This is the headline number: it answers "are we catching problems earlier or later?" It's also why CD failures get their own `cd` label distinct from pre-merge `ci` failures — Step 18 catches things before merge, Step 19 only catches things after the change already merged. Note what `cd` does *not* claim: it means the CD workflow itself failed after merge (build/package/auth/upload/deploy), not that a confirmed defect reached a live user — a `cd` failure often means the previous version stayed live and nothing new shipped. `smoke` is the opposite case and gets its own line: the deploy worked and the smoke test then failed against the live app, so a `smoke` issue is a defect that did reach users. `security`/`accessibility`/`performance` labels are a separate, informational classification layered on top of a stage label, never counted as their own row here — an issue is counted once, under its stage. |
| **Security / accessibility / performance** | How many issues carried each of these classification labels — reported on its own line, informational only, never added to the stage counts. |
| **Average requirement delivery time** | Mean hours from requirements kickoff to CD-live, across that period's releases. |
| **Coverage trend** | Mean combined statement and branch coverage % across that period's releases. Releases measured under different coverage methods are never averaged together — a measurement fix shows as a series break, not as an improvement or regression. |
| **Mutation score trend** | Mean mutation score on each release's changed code — how well new code is tested, not the codebase as a whole. |
| **Performance trend** | The last Lighthouse score and bundle size recorded in the period, and the change from the period before. |
| **Assurance** | Requirements verified out of the total, releases shipped with a critical requirement lacking effective assertions, and releases shipped with unresolved significant risks — separate figures, never combined, so excellent coverage can't hide shipped risk. |
| **Manual testing** | Releases where manual testing was performed versus skipped, and how many defects it found when performed — over time, which kinds of change manual testing actually helps with. |
| **Bug-fix churn** | Mean bugs raised per release — the same numerator as defect density, but tracked as its own row so a churn spike is visible even in a period where release count also moved. |

Each report also closes with a plain-language comparison of the most recent bucket against the
oldest one in that report (velocity, post-merge delivery-failure rate, delivery time — up, down,
or flat), so you don't have to eyeball 8 rows of numbers to get the headline. Every release also
carries an outcome: `deployed`, `deployed-smoke-failed` (it went live, then failed its smoke test
against the live URL), or `merged-deployment-failed` (the change merged but Step 19's CD watch
failed, so it never actually went live) — velocity and delivery-time only count releases that went
live, while defect density, the shift-left histogram, and coverage trend count every merged
release regardless of outcome, since a defect or a coverage number doesn't stop being real just
because the deploy itself failed. If fewer than two releases exist yet, both reports say so
plainly instead of drawing a trend line through one data point.

#### When it's triggered automatically

Every successful release counts. There's no counter file: the release count is the number of
post-change reports in `reports/` whose change actually went live (Step 21a). Each run adds its own
report rather than incrementing a shared number, so two runs that deploy at the same time can't
lose each other's release. When the count passes a multiple of the configured cadence — **10 by
default**, e.g. every 10th release — that no periodic report covers yet, `quality-reporter` runs
automatically. It runs in the same pipeline run that reached the milestone (or the next one, if two
concurrent runs each narrowly missed it), and the two new report paths (plus a one-line
headline summary) are folded into that run's final summary to you. No separate action needed.

The cadence is `releaseReportCadence` in your project's `.waypoint/config.json` — change it there
if you want reports more or less often (e.g. `5` for a fast-moving project, `20` for a slower one).

#### How to trigger it manually

Run `/waypoint:quality-report` — no arguments needed. It spawns `quality-reporter` against whatever release
history already exists, writes both reports, commits them, and tells you the
two file paths plus a one-line headline summary (velocity trend, post-merge delivery-failure rate).
There's no loop or retry cap here — it's a deterministic read over existing data, so a stale or
unwanted run just gets superseded the next time this runs, automatically or by hand. Use it any
time you want a current read without waiting for the cadence to land on a milestone: before a
retro, a stakeholder update, or just out of curiosity.

### The plugin vs. your project's settings

Waypoint is a Claude Code plugin: the pipeline's skills, agents and shared standards — with
conditional blocks for the optional layers — live in the plugin, are the same for every project,
and update together. Nothing in them is specific to any one project. `/waypoint:init` inspects
*your* project and writes everything specific to it into *your* `.waypoint/` directory:
`config.json` (name, package manager, enabled layers, thresholds, WCAG tags, report cadence) and
`stack.md` (real framework names, file locations, run commands and accessibility-scan patterns per
layer). The agents read `.waypoint/` while they run, including which optional layers to apply.
`.waypoint/` is yours — edit it freely. See the [User Guide](User-Guide) to set it up.

Step numbers are fixed IDs: every Waypoint project uses the same number for the same step, and
they're never renumbered. A run without an optional layer skips that layer's steps (Steps 6 and 10
without BDD, Step 13 without the path-prefixed deploy layer, Step 11a without Storybook).

The plugin is checked in CI (`scripts/run-fixture-tests.js`,
`.github/workflows/validate-templates.yml` in this repo) as it is and as an agent reads it under
all eight combinations of optional layers, along with its manifests, its `.waypoint/` templates and
`examples/throughline`'s real `.waypoint/`. An edit that breaks the pipeline's internal consistency
fails a build instead of only surfacing in someone's real run: a `Step N` reference to a step
that's skipped or doesn't exist, layer-only text (like `test:bdd`) outside its layer's block,
leftover template syntax, an unbalanced/unknown `WAYPOINT:OPTIONAL` block, an agent description
naming the wrong step, a spawned agent or `${CLAUDE_PLUGIN_ROOT}` path that isn't in the plugin, or
a missing or invalid config field or stack section. Two things it deliberately does *not* check:
whether the prose `/waypoint:init` writes into a real `stack.md` is *good* (that still needs a
human/LLM reading it), and whether an author wrote the step number they meant — a mention of Step 12 where Step 15 was intended still passes, because Step 12 exists. See
`scripts/README.md` for the full breakdown if you're extending the templates.

Those checks prove the plugin is *consistent*; they can't prove an agent *does* what its
definition says. That's the job of a separate **behavioural eval suite**
(`plugins/waypoint/evals/`), which runs individual agents against small fixture repos built to
tempt a specific failure, with Claude Code's `claude plugin eval` harness, and grades what they
did deterministically: the `STATUS:` they reported, the files they changed, the commands they
actually ran. Every guarantee is tested in both directions — a case where the agent must act, and
a near-identical control where it must not — and each case runs several times, reporting a rate
rather than a single pass. The first guarantee covered is that `bug-fixer` fixes the
implementation rather than bending a correct test (with a control where the test really is wrong
and must be corrected, and declared). Its baseline passed 10 runs out of 10, every fix verified by
a real green test run. The suite runs on demand from a manual GitHub workflow, not on every push,
since each run is a real agent session; it's Waypoint's own regression check and nothing in an
adopting project's pipeline reads it. Design and results: `docs/design/behavioural-evals.md` and
`plugins/waypoint/evals/README.md`.

## A hypothetical example

To make the stages concrete, here's how a small, ordinary change might move through the pipeline
for a fictional project — a React/Node todo-list app called `taskly`, with the BDD layer off and
the path-prefixed deploy layer off (a normal server-hosted app, not a GitHub Pages build).

**The request:** the user types `/waypoint:ship-feature let users mark a task as high priority, with a
visual indicator in the list`.

1. **Requirements.** `requirements-analyst` reads `taskly`'s existing task model and list component,
   then drafts `requirements.md`: a `priority` field on the task model (default `normal`, allowed
   values `normal`/`high`), a toggle in the task's edit UI, a visual indicator (icon + color, not
   color alone, to satisfy accessibility) in the list view, and a testable WCAG criterion for the
   indicator's contrast and screen-reader label. It asks the user one clarifying question — "should
   high-priority tasks sort to the top, or keep their existing order?" — and the user answers
   "keep existing order, that's a separate feature." **The user reviews and approves the
   requirements** — the first human gate.
2. **Design.** `solution-designer` proposes the file-level changes: a migration for the new
   `priority` column, a change to the task API's create/update handlers, a new `PriorityBadge`
   component, and a coverage map showing which requirement each test will cover. `solution-reviewer`
   checks it against the requirements, flags that the design doesn't say what happens to *existing*
   tasks after the migration runs, and sends it back. The designer adds an explicit default-backfill
   note; the reviewer approves on the second pass. No human is asked to weigh in on this loop.
3. **Branch.** `feature/high-priority-tasks` is created off `main`.
4. **Tests, written red.** `unit-test-author` writes tests for the model default, the API validation
   (rejecting an invalid priority value), and the badge component's rendering and ARIA label;
   `e2e-test-author` writes a test that marks a task high-priority through the UI and asserts the
   badge appears. Each test is tagged with the requirement it verifies, and the orchestrator checks
   every requirement has at least one before moving on. Both are run and confirmed to fail — not because of a typo, but because the
   feature genuinely doesn't exist yet.
5. **Implementation.** `implementer` writes exactly enough code to turn those tests green: the
   migration, the API change, the badge component, the toggle. No unrelated refactor of the task
   list, even though the implementer notices the list component could be tidied up — that's out of
   scope for this change.
6. **Full suites + bug loops.** The full unit and e2e suites run. One unrelated flaky test in the
   existing suite fails; `bug-fixer` is handed that single failure and its reproduce command, fixes
   the root cause (a timing issue, unrelated to priority), and the suite goes green.
7. **Quality gates.** `qa-reviewer` traces each requirement to the code and test that satisfy it,
   asks which plausible wrong implementations would still pass (e.g. a priority that's saved but
   not reloaded — caught by the e2e test's reload step), checks the diff for code quality and
   security hygiene, confirms
   the accessibility criterion from step 1 has an automated scan behind it, and checks combined
   coverage against `taskly`'s threshold. Coverage is a point short on the migration's rollback
   path; `qa-reviewer` adds the missing test itself rather than escalating.
8. **Manual testing.** The app starts locally and the user is given a URL. They mark a task
   high-priority, see the badge, and confirm it looks right — the second and last human gate.
9. **Ship.** The branch merges via PR, CI/CD run and pass — the release is recorded as `deployed`
   in `state.md`. `docs-updater` checks whether `taskly`'s README mentions the task model and
   updates it, and `report-generator` writes `reports/2026-07-25-high-priority-tasks.md`
   summarizing the requirement, the design, every test file touched, the one flaky-test bug raised
   and fixed along the way, and the total time — including the time spent waiting on the two human
   gates. Both land together on one `docs/high-priority-tasks` housekeeping PR, which auto-merges
   since `taskly`'s repo has no required-review rule on it; no redeploy is triggered, since
   `taskly`'s CD workflow excludes `reports/**` from its trigger paths.

Nothing about *this* example is special — it's deliberately mundane, because the guarantees above
are meant to hold just as well for a one-field change as for something architecturally bigger.
