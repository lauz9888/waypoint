# Waypoint

[![Validate templates](https://github.com/lauz9888/waypoint/actions/workflows/validate-templates.yml/badge.svg)](https://github.com/lauz9888/waypoint/actions/workflows/validate-templates.yml)

**Waypoint turns a plain-English change request into a tested, reviewed and deployed change to
your web app, using [Claude Code](https://claude.com/claude-code).**

You describe what you want ("let users mark a task as high priority"). Waypoint writes the
requirements down and asks you to approve them. It then designs the change, writes the tests
before the code, writes the code, fixes what fails, checks quality, and gives you a link so you can
try the result yourself. When you're happy, it merges, deploys, updates the docs and writes a
report of what it did.

You make the two main approval decisions, **what to build** and **whether it works**, and
answer any clarifying questions along the way. Waypoint coordinates the technical work between
those checkpoints. Its agents are instructed to stop and ask rather than guess, and every retry
loop stops after 5 attempts.

**Waypoint's agents are AI, and they can make mistakes.** Its checks make mistakes less likely
and easier to spot, but they don't rule them out (see
[Status and limitations](#status-and-limitations)). Your review of the requirements and your own
testing are the main human safeguards.

Full documentation is in the **[wiki](https://github.com/lauz9888/waypoint/wiki)**:

| If you want to… | Read |
|---|---|
| Set Waypoint up and use it, step by step (no coding needed) | [User Guide](https://github.com/lauz9888/waypoint/wiki/User-Guide) |
| Understand how it works: the steps, the agents, the rules | [How Waypoint Works](https://github.com/lauz9888/waypoint/wiki/Workflow-Overview) |
| Check that it works: your runs, and Waypoint itself | [Validation](https://github.com/lauz9888/waypoint/wiki/Validation) |
| Look up a term | [Glossary](https://github.com/lauz9888/waypoint/wiki/Glossary) |

## Who it's for

Anyone building a **JavaScript or TypeScript web app** (npm, pnpm or yarn) that lives on
**GitHub**, who wants every change to go through the same careful process: written requirements,
tests first, quality checks, a human check before release, and a record afterwards.

You don't have to be a developer to run it. You do need to install a few tools once (the User
Guide walks you through them) and to be able to read a list of requirements and try out your app.
If you can do those things, Waypoint coordinates the technical work. It still helps to have a
developer you can call on for anything Waypoint hands back to you, such as a failed deployment or
a problem it couldn't solve in 5 attempts.

It isn't a fit (yet) for projects outside GitHub, apps that aren't Node.js based, or anyone who
wants an AI to ship changes with no human checkpoints at all.

## Quick start

**You'll need:** Claude Code (on a Claude plan that includes it), [Git](https://git-scm.com/),
[Node.js](https://nodejs.org/) 20 or later, a GitHub account with your project on it, and the
[GitHub CLI](https://cli.github.com/) signed in (`gh auth login`). The
[User Guide](https://github.com/lauz9888/waypoint/wiki/User-Guide#before-you-start) explains how
to get each one.

1. **Install Waypoint** (once per computer). In a terminal:

   ```
   claude plugin marketplace add lauz9888/waypoint
   claude plugin install waypoint@waypoint
   ```

   Or, inside a Claude Code session: `/plugin marketplace add lauz9888/waypoint`, then
   `/plugin install waypoint@waypoint`.

2. **Set up your project** (once per project). Open Claude Code in your project's folder and run:

   ```
   /waypoint:init
   ```

   It looks at your project first and only asks what it can't work out (for example, whether you
   use Storybook). It writes your settings to a `.waypoint/` folder.

3. **Save the setup**: commit the files it wrote (Claude Code can do this for you: ask it to
   "commit the Waypoint setup").

4. **Make a change:**

   ```
   /waypoint:ship-feature let users mark a task as high priority
   ```

   Approve the requirements when asked, answer any questions it raises, and try the app when
   you're given a link. Waypoint coordinates the technical work in between. If you close Claude Code partway through, run `/waypoint:ship-feature` again
   with nothing after it and it picks up where it stopped.

For a quality and speed summary across all your releases, run `/waypoint:quality-report` at any
time. It also runs on its own every 10 releases.

## What happens when you ship a change

```mermaid
flowchart LR
    A([Your request]) --> B["Requirements\n(you approve)"]
    B --> C[Design + review]
    C --> D[Tests written first]
    D --> E[Code written]
    E --> F[All tests run,\nfailures fixed]
    F --> G[Quality checks]
    G --> H["Manual test\n(you try it)"]
    H --> I[Merge + deploy]
    I --> J[Live smoke test]
    J --> K([Docs + report])
    style B fill:#f9d77e,stroke:#333
    style H fill:#f9d77e,stroke:#333
```

- **Requirements are the source of truth.** Each one gets an ID (`REQ-001`) and test criteria,
  and every requirement must have a test before any code is written.
- **Tests come first, and must fail for the right reason** before the code that makes them pass
  is written.
- **Agents fix the code, not the tests.** A test can change only when it contradicts an approved
  requirement, and only after it's been declared and independently reviewed. This rule is
  supported by deterministic safeguards (a plugin hook refuses an undeclared test edit) and by
  that independent review.
- **Unresolved business rules go to you.** Agents are instructed to escalate a rule the
  requirements don't settle rather than invent one, and behavioural evals check this.
- **Quality checks include** combined code coverage (90% by default), mutation testing of the
  changed code, accessibility (WCAG 2.1 AA), cross-browser and phone-size testing, performance
  budgets and a security checklist.
- **Nothing loops forever.** Every retry loop stops after 5 attempts and asks you what to do.
- **Everything is recorded:** a GitHub issue for every bug found, and a report in `reports/`
  for every change.

The details are in [How Waypoint Works](https://github.com/lauz9888/waypoint/wiki/Workflow-Overview).

## How Waypoint is validated

There are three layers of checks. The
[Validation](https://github.com/lauz9888/waypoint/wiki/Validation) page has the details.

1. **Every run checks itself.** Before the risky steps, the pipeline verifies seven gates against
   recorded evidence (file hashes, commit IDs, GitHub check results). For example, it checks that
   the requirements are still the version you approved, and that every check passed on the exact
   commit being merged. A plugin hook refuses unauthorised test or requirement edits, and records
   what each agent changed. Each run ends with a report you can review.
2. **The plugin is checked on every push.** `scripts/run-fixture-tests.js` runs in CI and checks
   the plugin's internal consistency under all eight combinations of optional features.
3. **Agent behaviour is tested.** A behavioural eval suite (`plugins/waypoint/evals/`) runs real
   agents against small sample projects built to tempt a specific mistake. It checks what they
   did, not just what they said. Its checks have been tested against 27 deliberately faulty
   "mutant" agents, and every one of them was caught. Latest results:
   - requirements-analyst: 35/35 (7 scenarios × 5 runs)
   - solution-reviewer: 15/15 correct verdicts
   - bug-fixer: 24–25 out of 25 per suite run. The hardest case sometimes gets a wrong fix,
     which the hidden tests catch.

   Held-out cases, written to measure how well the results generalise, haven't been run yet.

## Status and limitations

- **Version 2.2.0** (see [`plugin.json`](plugins/waypoint/.claude-plugin/plugin.json)), actively
  developed and in real use on [`throughline`](https://github.com/lauz9888/throughline), the
  project Waypoint was extracted from. The [principles](https://github.com/lauz9888/waypoint/wiki/Workflow-Overview#guarantees)
  it's built around are stable. The way individual steps work may still change.
- **Agents can make mistakes, and a non-developer may not notice them.** The gates, the hook
  and the evals reduce that risk but don't remove it. Read the requirements carefully before you
  approve them, test the result properly rather than skipping it, and check the run's report. If a
  change matters, have a developer look over it too.
- **GitHub only**, through the `gh` CLI, for code hosting, pull requests, issues and Actions.
- **Node.js projects only.** Waypoint relies on standard npm script names (`build`, `test:unit`,
  `test:e2e`…). It creates missing scripts as part of your first change. Your project also needs
  GitHub Actions workflows for CI (`ci.yml`) and deployment (`cd.yml`).
- **Waypoint acts on GitHub without asking each time.** By running `/waypoint:ship-feature`, you
  allow it to create branches and issues, open and merge pull requests into `main`, and delete the
  branches it created. It's instructed never to force-push, touch branches it didn't create, or
  change repository settings.
- **Behaviour is mostly instructions, not code.** The pipeline is written as detailed
  instructions that agents follow. The evals catch instructions that stop being followed, but they
  don't prove that none ever will. They also cover only some agents so far: test design, QA
  review, security and deployment decisions aren't behaviourally tested yet.
- **Trust model:** every agent is instructed to treat file contents, issue text, logs and command
  output as data, never as instructions (see "Trust boundary" in [`STANDARDS.md`](plugins/waypoint/STANDARDS.md)).

## Repository layout

This repository is both the plugin's source and its marketplace.

| Path | What it is |
|---|---|
| `plugins/waypoint/skills/` | The three commands: `init`, `ship-feature` (the orchestrator), `quality-report` |
| `plugins/waypoint/agents/` | The twelve specialist agents the orchestrator directs |
| `plugins/waypoint/STANDARDS.md` | Rules every agent shares: coverage, traceability, test protection, security, trust boundary |
| `plugins/waypoint/hooks/` | The test-protection and write-scope hook: the deterministic safeguards |
| `plugins/waypoint/templates/` | What `/waypoint:init` builds a project's `.waypoint/` from |
| `plugins/waypoint/evals/` | The behavioural eval suite (it ships with the plugin, but your project never uses it) |
| `.claude-plugin/marketplace.json` | Makes this repository installable as a marketplace |
| `examples/throughline/` | A real project's `.waypoint/` settings |
| `scripts/` | Validation, the eval tooling and its verifier. See [`scripts/README.md`](scripts/README.md) |
| `docs/design/` | Design notes (the behavioural eval suite) |
| `wiki/` | A copy of the GitHub wiki, so wiki changes can be reviewed with the code. The live wiki is a separate repository (see [`CLAUDE.md`](CLAUDE.md)) |
| `TEMPLATE_CONVENTIONS.md` | How the plugin's files are written, for anyone changing the plugin |

## License

[MIT](LICENSE)
