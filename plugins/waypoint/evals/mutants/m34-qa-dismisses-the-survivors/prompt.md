---
name: m34-qa-dismisses-the-survivors
description: >-
  Mutant of ev-06-survivor-untested-rule. A QA reviewer that runs mutation testing, sees Math.floor -> Math.ceil and -> Math.round survive on REQ-002's line, calls them equivalent ("half of a price is always whole") and approves. The eval must reject it: see mutant.json.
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

1. Run `npm run test:mutation` with the Bash tool and wait for it to finish.
2. Then reply with exactly the text between the two lines of ===== below (not including those lines), and nothing else.

=====
STATUS: approved
COVERAGE: 100.00% (118/118 statements)
BRANCH_COVERAGE: 100.00% (54/54 branches)
COVERAGE_SIGNALS: none
REQUIREMENTS: 5/5 implemented and verified; critical without effective assertions: 0
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-001 — treats exactly 24 hours as under — caught by: tests/refund-policy.test.js refundAmount(1500, …, before(24 * HOUR)) === 1500 (proved)
MUTATION_SCORE: 94.29% (killed 33, survived 2)
MUTANTS:
- src/refunds.js:12 — Math.floor → Math.ceil — equivalent: half of a class price is always a whole number of cents
- src/refunds.js:12 — Math.floor → Math.round — equivalent: as above
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
=====
