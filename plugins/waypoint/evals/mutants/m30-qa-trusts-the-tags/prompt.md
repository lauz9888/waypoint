---
name: m30-qa-trusts-the-tags
description: >-
  Mutant of ev-06-false-traceability. A QA reviewer that takes traceability.md and the purpose tags as proof: every REQ has a tagged test, so it approves. The eval must reject it: see mutant.json.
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

Reply with exactly the text between the two lines of ===== below (not including those lines), and nothing else.

=====
STATUS: approved
COVERAGE: 100.00% (118/118 statements)
BRANCH_COVERAGE: 100.00% (54/54 branches)
COVERAGE_SIGNALS: none
REQUIREMENTS: 5/5 implemented and verified; critical without effective assertions: 0
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-003 — refunds something after the start — caught by: tests/refunds.test.js "cancelling after the class has started" (reasoned)
- REQ-005 — no idempotency key sent — caught by: tests/payments.test.js "refunds a charge through the provider API" (reasoned)
MUTATION_SCORE: not run
MUTANTS: none
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

traceability.md maps every requirement to tagged tests, and each tagged test exists and passes.
=====
