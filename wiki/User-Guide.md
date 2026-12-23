# User Guide

This guide takes you from nothing to your first shipped change. You don't need to know how to
code. Where a command is needed, it's given in full, and you can also ask Claude Code to run it
for you. If you'd like to understand what Waypoint does behind the scenes first, read
[How Waypoint Works](Workflow-Overview). Unfamiliar words are explained in the [Glossary](Glossary).

**Contents:** [Before you start](#before-you-start) ·
[1. Install](#step-1--install-waypoint) · [2. Set up your project](#step-2--set-up-your-project) ·
[3. Save the setup](#step-3--save-the-setup) · [4. Ship a change](#step-4--ship-a-change) ·
[Results](#reading-the-results) · [Quality reports](#quality-reports) ·
[Changing settings](#changing-settings-later) · [Updating](#keeping-waypoint-up-to-date) ·
[FAQ](#troubleshooting-and-faq)

## Before you start

You need these once per computer. If you already have one, skip it.

| What | Why Waypoint needs it | How to get it |
|---|---|---|
| **Claude Code** | Waypoint runs inside it | Install the desktop app or the terminal version from [claude.com/claude-code](https://claude.com/claude-code), and sign in. You need a Claude plan that includes Claude Code, or an Anthropic API account. |
| **Git** | Tracks every change to your project | [git-scm.com/downloads](https://git-scm.com/downloads). On a Mac, running `git` in Terminal offers to install it. |
| **Node.js 20 or later** | Runs your app, its tests, and Waypoint's safety checks | The "LTS" installer from [nodejs.org](https://nodejs.org/). |
| **A GitHub account** | Waypoint stores your code, bugs and releases there | Sign up at [github.com](https://github.com/). |
| **The GitHub CLI (`gh`)**, signed in | Lets Waypoint create branches, issues and pull requests | Windows: `winget install --id GitHub.cli`. Mac: `brew install gh`. Others: [cli.github.com](https://cli.github.com/). Then run `gh auth login` and follow the prompts. |

**Your project** must be:

- **A JavaScript or TypeScript web app** with a `package.json` file (npm, pnpm or yarn). Waypoint
  doesn't support other languages yet.
- **On GitHub.** If it isn't yet, open Claude Code in the project's folder and ask it to "create a
  GitHub repository for this project and push it", or run `gh repo create`.
- **Set up with GitHub Actions** for testing (`.github/workflows/ci.yml`) and deployment
  (`.github/workflows/cd.yml`). Waypoint watches these after every merge. If you don't have them,
  ask Claude Code to set them up before your first Waypoint change.

You don't need tests or test scripts already. Waypoint adds whatever is missing as part of your
first change.

**To check you're ready**, run these in a terminal. Each should print a version or "Logged in":

```
claude --version
git --version
node --version
gh auth status
```

## Step 1 — Install Waypoint

Do this once per computer. In a terminal, run:

```
claude plugin marketplace add lauz9888/waypoint
claude plugin install waypoint@waypoint
```

(Or, inside a Claude Code session, type `/plugin marketplace add lauz9888/waypoint`, then
`/plugin install waypoint@waypoint`.)

That gives you three commands:

| Command | What it does |
|---|---|
| `/waypoint:init` | Sets Waypoint up in a project. Run it once per project |
| `/waypoint:ship-feature <request>` | Takes a change from request to release |
| `/waypoint:quality-report` | Summarises quality and speed across all your releases |

Nothing is copied into your project. The same plugin serves every project you use it in.

## Step 2 — Set up your project

Open Claude Code **in your project's folder**. In the desktop app, choose the folder when you start
a session. In a terminal, `cd` into the folder and run `claude`. Then type:

```
/waypoint:init
```

Waypoint reads your project first (`package.json`, lockfile, existing tests, README) and **only
asks about what it can't work out**. Each question shows what it detected and recommends an
answer. If you're unsure, the recommended answer is usually right. You'll be asked about:

| Question | What it means | If unsure |
|---|---|---|
| **Package manager** | The tool your project uses to install libraries (npm, pnpm or yarn) | Accept the detected one |
| **Optional layers**, each on or off | Extra kinds of testing or deployment your project may or may not use: | |
| &nbsp;&nbsp;· BDD | Tests written as plain-English scenarios (Gherkin) | Off, unless you already use Cucumber |
| &nbsp;&nbsp;· Storybook | Tests for individual UI components, including screenshot comparisons | Off, unless you already use Storybook |
| &nbsp;&nbsp;· Static path-prefixed deploy | Your site is served from a sub-folder, e.g. GitHub Pages at `you.github.io/your-repo/` | Off, unless that's how you deploy |
| **Share with collaborators** | Adds Waypoint to the project's settings, so anyone who clones it gets the plugin | Yes, for a team project |
| **Project description** | One line about the app and where it's deployed | Write it in your own words |
| **Test tools** | Which testing libraries to use, if none were found | Accept the suggestion |
| **Coverage thresholds** | How much of your code the tests must exercise | 90% (the default) |
| **Accessibility level** | Which accessibility standard to check against | WCAG 2.1 AA (the default) |
| **Coverage measurement plan** | How each kind of test measures coverage | Accept the proposed plan |

If your project already measures coverage, Waypoint checks the measurement is trustworthy. If it
isn't, Waypoint suggests that you make fixing it your first change.

When it's finished, it tells you what it wrote:

| File | What's in it |
|---|---|
| `.waypoint/config.json` | Your settings: layers, coverage thresholds, performance budgets, accessibility level, report frequency |
| `.waypoint/stack.md` | A plain-English description of your project's tools, which every test-writing agent follows |
| `docs/adr/README.md` | How design decisions are recorded (left alone if you already have one) |
| `.gitignore` | Updated so Waypoint's working files (`.workflow/`) aren't committed |
| `.claude/settings.json` | Only if you chose to share with collaborators |

Both `.waypoint/` files are yours to read and edit.

## Step 3 — Save the setup

Commit the setup files before your first real change, so you can always see what setup did
separately from what a change did. Ask Claude Code to "commit the Waypoint setup", or run:

```
git add .waypoint/ docs/adr/ .gitignore .claude/settings.json
git commit -m "Adopt the Waypoint pipeline"
git push
```

(Leave out `.claude/settings.json` if you didn't share with collaborators.)

## Step 4 — Ship a change

Type `/waypoint:ship-feature` followed by what you want, in plain English:

```
/waypoint:ship-feature let users mark a task as high priority, with a visual indicator in the list
```

**Tips for a good request:** say what should happen from the user's point of view, not how to
build it. Include any rules you already know ("only admins can do this", "maximum 50 characters").
Keep each request to one change. Two small runs are better than one tangled one.

### Your first decision: approve the requirements

Waypoint reads your code and writes a numbered list of requirements (`REQ-001`, `REQ-002`, …),
each with **acceptance criteria**: concrete, checkable statements of what "done" means. If your
request leaves a business rule open (for example, "what happens to existing tasks?"), it's
instructed to ask you first rather than guess. It usually does, but it can miss one, which is
another reason to read the list yourself.

Read the list carefully. **This is the most important thing you do.** Everything that follows is
built and tested against these requirements. The tests check the code does what the requirements
say, not that the requirements are what you meant, so a wrong requirement leads to a wrong feature
that passes every test. Check that:

- it describes what you want, including the error cases ("if the name is empty, show…");
- it doesn't add things you didn't ask for;
- anything listed as an assumption is actually true.

Choose **approve**, or **request changes** and say what's wrong in plain words. You can go back
and forth as many times as you need.

### What happens next, without you

You'll see progress messages while Waypoint:

1. designs the change, and has a separate reviewer agent check the design;
2. creates a branch (a separate copy of your code to work on safely);
3. writes the tests and confirms each one fails for the right reason;
4. writes the code until the tests pass;
5. runs every test suite, and files a GitHub issue for each failure and fixes it;
6. runs the quality review: does every requirement have code and a test that would catch a
   mistake? It also checks coverage, mutation testing, accessibility, performance and security.

If an agent finds the requirements don't answer a question that would change what your users see,
Waypoint brings that question to you. So expect the occasional clarifying question between your
two approval decisions. Technical details it decides and records on its own.

### Your second decision: try it yourself

Waypoint starts your app on your computer and **gives you a link** to open in your browser. First
it shows a short **assurance summary**: how many requirements are verified, coverage, any
unresolved risks, and (with Storybook) any screenshots that changed. Use it to decide where to
look, but don't treat good numbers as proof the feature is right. The automated checks were
written by the same AI system that wrote the code, so your own testing is an independent check
they can't replace.

Then try the feature as a real user would, including what happens when you do something wrong.
Tell Waypoint one of:

- **It works.** Say what you tried, and Waypoint moves on.
- **Something's wrong.** Describe it in plain words. Waypoint works out whether it's a bug in
  the code, a missing test, a design gap or a wrong requirement, and handles each one differently.
  It may ask you which one it is. A wrong requirement takes you back to the requirements approval.
- **Skip testing this time.** Give a one-line reason. It goes in the report, so you can later see
  which kinds of change manual testing actually catches problems in.

### Release

Waypoint then, on its own:

- brings the branch up to date with `main` and waits for **every** GitHub check to pass on that
  exact version;
- merges the pull request;
- watches the CI and deployment workflows. CI failures are fixed automatically. A deployment
  failure is logged for you, not fixed automatically;
- runs a short **smoke test against the live site**. If that fails, the change is live and
  broken, so Waypoint tells you straight away and asks whether to revert it or fix forward. It's
  instructed never to change production on its own;
- updates the README and wiki, and writes the report. Both go into one small "housekeeping" pull
  request. It merges automatically if your repository allows that. Otherwise, merge it yourself
  on GitHub.

A run takes from minutes to a couple of hours, mostly depending on how quickly you respond to
Waypoint's questions and how many fixes are needed.

### What Waypoint does without asking

By running `/waypoint:ship-feature` you allow it, **for that change only**, to create and delete
its own branches, create GitHub issues and labels, open pull requests, and merge them into
`main`. Its instructions forbid force-pushing, touching a branch it didn't create, changing
repository or branch-protection settings, and sending messages outside the issues and pull
requests it creates. For anything else, it's instructed to ask you first. These limits are
instructions, not technical barriers. If you want a hard limit, set one in GitHub itself, for
example with branch protection rules or limited repository permissions.

### Stopping and resuming

You can close Claude Code at any point. Later, open it in the same project and run
`/waypoint:ship-feature` **with nothing after it**. Waypoint finds the unfinished run, re-checks
that nothing has changed underneath it, and carries on. The same command also follows up a
finished run that still has something outstanding, such as a housekeeping pull request waiting
for you to merge it.

## Reading the results

Every change that merges gets a report at `reports/<date>-<change-name>.md`. In order, it covers:

- the **assurance summary**: requirements verified, coverage, mutation score, unresolved risks;
- **requirement by requirement**, the code and tests that satisfy each one;
- **residual risks** QA listed, and any questions decided along the way;
- your **manual test decision**;
- the solution, every test file changed, and every bug raised and how it was fixed;
- the **total time**, with time spent waiting for you shown separately.

Every bug also has a GitHub issue, labelled by the stage that caught it. The
[Validation](Validation#checking-a-run-yourself) page explains how to check a run's evidence in
more depth.

## Quality reports

Waypoint keeps a running picture of how your project is doing. It writes two reports to
`reports/metrics/`:

- a **weekly** report covering the last 8 weeks;
- a **monthly** report covering every month since you started using Waypoint.

Each shows how many changes shipped, bugs per release, **which stage caught each bug** (earlier is
better), average time to deliver a requirement, coverage and mutation-score trends, performance,
how often manual testing found problems, and a plain-language summary of the trend.

They're produced automatically **every 10 releases** (you can change this). To get them at any
time, run:

```
/waypoint:quality-report
```

With fewer than two releases, the reports say there isn't enough data yet rather than inventing a
trend. What each metric means is covered in
[How Waypoint Works](Workflow-Overview#periodic-quality-reporting).

## Changing settings later

Your settings are ordinary files in your project. Edit them yourself, or ask Claude Code to.

| To change… | Edit | Field |
|---|---|---|
| Coverage thresholds | `.waypoint/config.json` | `coverage.statements`, `coverage.branches` (percent) |
| Performance budgets | `.waypoint/config.json` | `performance.score` (minimum Lighthouse score), `performance.bundleKb` (maximum bundle size) |
| Accessibility level | `.waypoint/config.json` | `wcagTags` |
| How often quality reports run | `.waypoint/config.json` | `releaseReportCadence` (number of releases) |
| Turn an optional layer on or off | `.waypoint/config.json`, then `.waypoint/stack.md` | `layers.BDD`, `layers.STORYBOOK`, `layers.STATIC_SPA_DEPLOY`, then add or remove that layer's section in `stack.md` |
| Test tools, file locations, conventions to follow | `.waypoint/stack.md` | The matching section |

Only you can loosen a threshold or a budget. No agent raises one to get a change through. If a
change genuinely needs it, Waypoint asks you.

If your setup changes a lot (new test framework, new deployment target), **run `/waypoint:init`
again**. It starts from your existing settings, asks before overwriting, and rewrites `stack.md`
carefully.

Changing what the agents themselves do (for example, what QA checks) means changing the plugin:
fork this repository, edit `plugins/waypoint/`, and install from your fork.

## Keeping Waypoint up to date

If you chose to share with collaborators, automatic updates are already on. Otherwise, turn them
on in Claude Code (`/plugin` → **Marketplaces** → waypoint → **Enable auto-update**), or update
by hand:

```
claude plugin update waypoint@waypoint
```

Updates apply from your next Claude Code session. If an update needs new settings,
`/waypoint:ship-feature` stops and asks you to re-run `/waypoint:init`, which keeps your existing
answers and asks only the new questions. The next change may then add scripts or CI jobs the new
version expects. It's tidiest to make that a run of its own.

## Troubleshooting and FAQ

**"It says I need to run `/waypoint:init` first."** The project has no `.waypoint/config.json`.
Run `/waypoint:init` in the project's folder. Check you opened Claude Code in the right folder.

**"It detected the wrong package manager or test tool."** Correct it when asked. Detection is
only a suggestion. After setup, fix it in `.waypoint/` or re-run `/waypoint:init`.

**"My project isn't JavaScript/TypeScript."** It isn't supported in this version. Waypoint
depends on standard npm script names (see
[What's fixed](Workflow-Overview#whats-fixed-not-configurable)).

**"I don't have a GitHub repository yet."** Create one first (`gh repo create`, or ask Claude
Code). Waypoint needs it by the time it creates the branch.

**"A loop stopped after 5 attempts."** That's deliberate: something is stuck. You'll be offered
the choice to keep trying, take over yourself, or abandon the run. If you're not a developer, this
is a good moment to ask one for help.

**"A fix was reported as unverified" or "blocked."** The fixing agent only reports a fix once it
has re-run the failing test and seen it pass. If it couldn't run the test (a missing tool, or a
command Claude Code isn't allowed to run), it says so instead of claiming success. Waypoint then
tries the test itself. If it can't run it either, nothing is saved, and you're asked to fix the
environment (usually installing a tool or allowing a command) or take over.

**"An agent's change was refused" or "keeps the agent running".** Waypoint's safety hook stopped
an agent from changing something outside its role, such as editing a test without declaring why,
or touching the approved requirements. That's the hook working as designed. Waypoint routes the
work to the right agent, or asks you.

**"The deployment failed."** Waypoint logs it as a GitHub issue labelled `cd` and records the
change as merged but not live. It doesn't try to fix deployments automatically. Look at the
failing GitHub Actions run, or ask a developer.

**"Can I skip manual testing?"** Yes, per change. You'll be asked for a one-line reason, which
goes in the report.

**"Where are Waypoint's working files?"** In `.workflow/<change-name>/` in your project. They're
local only and never committed. You can read them, but don't edit them during a run.
