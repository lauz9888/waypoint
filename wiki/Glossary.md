# Glossary

Plain-language meanings of the terms used across Waypoint's documentation.

| Term | Meaning |
|---|---|
| **Acceptance criteria** | Concrete, checkable statements of what "done" means for a requirement, e.g. "an empty name shows the message *Name is required*". |
| **Accessibility (WCAG)** | Making an app usable by people with disabilities. WCAG is the international standard. Waypoint checks level 2.1 AA by default. |
| **ADR (Architecture Decision Record)** | A short note in `docs/adr/` recording a significant design decision and why it was made. |
| **Agent (subagent)** | A specialist AI worker with one job, such as writing tests or reviewing a design. Waypoint has twelve. |
| **Assurance summary** | The short overview shown before manual testing and at the top of each report: requirements verified, coverage, mutation score, unresolved risks. |
| **BDD** | Behaviour-driven development: tests written as plain-English scenarios ("Given… When… Then…"). An optional Waypoint layer. |
| **Branch** | A separate line of work in Git, so a change can be built without affecting the main version (`main`) until it's merged. |
| **Bug-fix loop** | Waypoint's cycle of running tests, filing each failure as an issue, fixing it and re-running. Capped at 5 attempts. |
| **CI / CD** | Continuous integration (automatic checks on every change) and continuous deployment (automatic release after merge). On GitHub these run as Actions workflows, `ci.yml` and `cd.yml`. |
| **Clarification** | A question an agent raises when the requirements don't say what to do. If the answer affects what users see, it goes to you. |
| **Commit** | A saved snapshot of changes in Git. |
| **Coverage** | How much of the code the tests actually run. *Statement* coverage counts lines. *Branch* coverage counts both sides of every decision. Waypoint requires 90% of each by default. |
| **E2E (end-to-end) test** | A test that drives the real app in a browser, the way a user would. |
| **Eval** | A test of an *agent's* behaviour: the agent runs on a sample project and is graded on what it did. |
| **Gate** | A condition the orchestrator verifies against recorded evidence before a step, such as "the requirements are still the approved version". |
| **GitHub CLI (`gh`)** | A command-line tool that lets Waypoint work with GitHub: branches, issues, pull requests, Actions. |
| **Held-out case** | An eval written and kept apart from tuning, used only to measure whether results generalise. |
| **Hook** | Code that Claude Code runs automatically around an agent's actions. Waypoint's hook refuses edits outside an agent's role. |
| **Housekeeping PR** | The small pull request at the end of a run that carries the doc updates, the report and the release metrics. |
| **Human decision (gate)** | One of the two points where Waypoint waits for you: approving the requirements, and testing the result. |
| **Integrated test** | A unit test that crosses a real boundary (files, database, network, other modules) to check things really work together. |
| **Isolated test** | A unit test that checks one piece of logic with its dependencies replaced by stand-ins. |
| **Issue** | A GitHub ticket. Waypoint files one for every bug it finds and one to track each change. |
| **Layer (optional)** | An extra kind of testing or deployment a project can switch on: BDD, Storybook, or static path-prefixed deploy. |
| **Manual test** | You trying the app yourself, through a link Waypoint gives you, before it's released. |
| **Merge** | Combining a branch's changes into `main`. |
| **Mutant** | A deliberately faulty version of something, used to prove a check can catch faults. *Mutation testing* inserts small bugs into code to see if the tests notice. Waypoint's eval suite uses faulty *agents* the same way. |
| **Orchestrator** | `/waypoint:ship-feature` itself: the coordinator that runs the steps, spawns the agents and talks to you. |
| **Performance budget** | A limit the app must stay within: a minimum Lighthouse score and a maximum bundle size. |
| **Plugin / marketplace** | A plugin adds commands and agents to Claude Code. A marketplace is where it's installed from. This repository is both. |
| **Property-based test** | A test that checks a rule holds across hundreds of generated inputs, not just a few examples. |
| **Pull request (PR)** | A proposal on GitHub to merge a branch, where checks run and changes can be reviewed. |
| **Red / green** | A *red* test fails, a *green* one passes. Waypoint writes tests red (before the feature exists) and then makes them green. |
| **Regression** | Something that used to work and broke. A *regression test* guards against it happening again. |
| **Requirement (`REQ-NNN`)** | One numbered, testable statement of what the change must do. The approved list is the authority for everything that follows. |
| **Residual risk** | A significant risk QA identified that the change ships with unresolved. Always shown to you, never hidden in a score. |
| **Risk (`RISK-NN`)** | Something existing that the change could break, identified at design and guarded by a test. |
| **Run** | One pass of `/waypoint:ship-feature` for one change, from request to cleanup. |
| **Slug** | A short name for a run derived from the request, such as `high-priority-tasks`. Used for the branch and the `.workflow/` folder. |
| **Smoke test** | A few quick tests run against the live site straight after deployment, to confirm it basically works. |
| **Storybook** | A tool for building and testing UI components on their own. An optional Waypoint layer, including screenshot comparison (visual regression). |
| **Traceability** | The two-way link between requirements and tests: every requirement has a test, and every test has a purpose. |
| **Unit test** | A test of one small piece of code. |
| **`.waypoint/`** | The folder in your project holding its Waypoint settings (`config.json`) and stack description (`stack.md`). |
| **`.workflow/`** | The local, uncommitted folder holding each run's working files and records. |
