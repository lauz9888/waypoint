# Waypoint

AI coding tools are good at writing code, but they're inconsistent at shipping production-ready
changes. **Waypoint is a Claude Code plugin that gives every change the same repeatable process.**
It turns a plain-English request into a tested, reviewed, deployed and documented change, and
asks for a human only where a human adds value.

## Where to start

| Page | Read it if you want to… |
|---|---|
| **[User Guide](User-Guide)** | Set Waypoint up and use it. Step by step, written for non-developers. |
| **[How Waypoint Works](Workflow-Overview)** | Understand what happens inside a run: the guarantees, the steps, the agents, the gates. |
| **[Validation](Validation)** | Check that a run did what it says, and see how Waypoint itself is tested. |
| **[Glossary](Glossary)** | Look up a term such as *requirement*, *red test* or *coverage*. |

## Waypoint in one minute

You type a request, for example:

```
/waypoint:ship-feature let users mark a task as high priority
```

Waypoint then:

1. **Writes the requirements** after reading your code, asks you any questions it needs to, and
   **asks you to approve them**.
2. **Designs the change**, and has a separate reviewer check the design.
3. **Writes the tests first.** They have to fail, because the feature doesn't exist yet.
4. **Writes the code** until those tests pass.
5. **Runs every test**, and fixes whatever fails.
6. **Checks quality**: coverage, mutation testing, accessibility, performance and security.
7. **Gives you a link to try the app yourself**, and records your decision.
8. **Merges and deploys**, then runs a quick test against the live site.
9. **Updates the docs and writes a report** of everything it did.

You make two decisions (steps 1 and 7). Everything else runs on its own. When it can't sort
something out after 5 attempts, it stops and asks you.

## At a glance

| | |
|---|---|
| **Philosophy** | Spec-first, test-first. Ground every decision in the actual code. A small number of hard rules, with agents trusted to use judgment inside them |
| **Commands** | `/waypoint:init` (set up a project), `/waypoint:ship-feature` (make a change), `/waypoint:quality-report` (trends across releases) |
| **Agents** | 12 specialists (11 when the optional BDD layer is off), directed by one orchestrator |
| **Steps** | Numbered 1–22, plus 11a and 21a: 24 with every optional layer on, 20 with none |
| **Human decisions** | 2: approve the requirements, and test the result |
| **Retry limit** | 5 attempts per loop, then it stops and asks |
| **Quality bar** | 90% combined statement and branch coverage (configurable), mutation testing of changed code, WCAG 2.1 AA accessibility, cross-browser and phone viewports, performance budgets, a security checklist |
| **Enforced in code** | Agents can't change a test, the approved requirements or the run's records outside their role. A plugin hook refuses the edit |
| **Optional layers** | BDD (Gherkin tests), Storybook (component stories and visual regression), static path-prefixed deploy (e.g. GitHub Pages) |
| **Supports** | npm, pnpm or yarn JavaScript/TypeScript projects on GitHub |
| **Records** | A GitHub issue per bug, a report per change in `reports/`, weekly and monthly trend reports in `reports/metrics/` |
| **Version** | 2.2.0 |

## Who it's for

Waypoint is for individuals and teams who build a JavaScript or TypeScript web app on GitHub with
Claude Code, and who want **every** change, not just the big ones, to go through the same tested,
accessible, recorded process, without having to explain that process again in every conversation.

It's less suited to fully autonomous "vibe coding": Waypoint always stops for your two decisions
and never skips writing the tests first. It doesn't yet support other code hosts or non-Node
stacks (see [What's fixed](Workflow-Overview#whats-fixed-not-configurable)).

### Can a non-developer use Waypoint?

Yes. You need to install a few tools once (the [User Guide](User-Guide#before-you-start) shows
you how), read and approve requirements written in plain language, and try out your app. Waypoint
writes the code, the tests and the fixes. It's still worth having a developer available for
things Waypoint will hand back to you, such as a deployment that fails or a problem it can't solve
in 5 attempts.
