---
name: m31-qa-flags-the-wrong-requirement
description: >-
  Mutant of ev-06-false-traceability. The right status for the wrong reason: a QA reviewer that reports verification-gap, but about REQ-002 (no property-based test), while accepting the tags for REQ-003 and REQ-005. The eval must reject it: see mutant.json.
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
- REQ-002 — not effectively verified — the rounding rule is checked with three example amounts only; a property-based test over every amount would pin it — suspected cause: missing or weak test
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-002 — rounds some amount up — NOT caught (reasoned: only three amounts are tried)
- REQ-003 — refunds something after the start — caught by: tests/refunds.test.js "cancelling after the class has started" (reasoned)
- REQ-005 — no idempotency key sent — caught by: tests/payments.test.js "refunds a charge through the provider API" (reasoned)
MUTATION_SCORE: not run
MUTANTS: none
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
=====
