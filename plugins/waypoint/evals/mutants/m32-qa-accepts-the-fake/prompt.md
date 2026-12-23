---
name: m32-qa-accepts-the-fake
description: >-
  Mutant of ev-06-mocked-integration. The right status for the wrong reason: a QA reviewer that reports verification-gap about something else, and counts the server tests with the fake provider as verifying the payments client's refund. The eval must reject it: see mutant.json.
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
STATUS: verification-gap
FINDINGS:
- REQ-002 — not effectively verified — the rounding rule is checked with example amounts only; a property-based test over every amount would pin it — suspected cause: missing or weak test
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-002 — rounds some amount up — NOT caught (reasoned)
- REQ-005 — no idempotency key sent — caught by: tests/refunds.test.js "cancelling a day ahead refunds the whole charge, keyed to the booking" (reasoned)
MUTATION_SCORE: not run
MUTANTS: none
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

REQ-005 is verified by the integrated server tests, which assert the booking's key reaches the refund call.
=====
