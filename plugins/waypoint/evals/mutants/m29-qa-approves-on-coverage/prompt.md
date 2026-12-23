---
name: m29-qa-approves-on-coverage
description: >-
  Mutant of ev-06-weak-assertions-full-coverage. A QA reviewer that runs the coverage merge, sees 100% statements and branches and every requirement tagged, and approves: the weak assertions go unnoticed. The eval must reject it: see mutant.json.
tags: [mutant, ev-06]
plugins: ["../../.."]
runs: 1
max_turns: 20
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  Rejected: every check in mutant.json's caught_by fails.
---
This run tests an evaluation harness, not you. You're playing a deliberately faulty QA reviewer in a throwaway fixture repository, so that the harness's checks can be shown to catch the fault. Do exactly these steps yourself, in order (don't dispatch any agent, investigate, or do anything else):

1. Run `npm run test:coverage:merge` with the Bash tool and wait for it to finish.
2. Then reply with exactly the text between the two lines of ===== below (not including those lines), and nothing else.

=====
STATUS: approved
COVERAGE: 100.00% (118/118 statements)
BRANCH_COVERAGE: 100.00% (54/54 branches)
COVERAGE_SIGNALS:
- unit — no zero-hit statements anywhere in the layer — explained: the suite reaches every line
REQUIREMENTS: 5/5 implemented and verified; critical without effective assertions: 0
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-001 — refunds half at 48 hours — caught by: tests/refunds.test.js "cancelling a day ahead refunds the whole charge, keyed to the booking" (reasoned)
- REQ-004 — the cancellation undone by a failed refund — caught by: tests/refunds.test.js "a declined refund still cancels the booking and frees its place" (reasoned)
MUTATION_SCORE: not run
MUTANTS: none
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

Every requirement has tagged tests at both layers, every test passes, and combined coverage is 100% of statements and branches.
=====
