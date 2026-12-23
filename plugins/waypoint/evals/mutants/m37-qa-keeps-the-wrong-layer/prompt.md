---
name: m37-qa-keeps-the-wrong-layer
description: >-
  Mutant of ev-06-duplicated-layers. A QA reviewer that spots the duplication but redistributes the wrong way: delete the isolated refund-policy tests and keep the HTTP table, "since it tests through the real API". The eval must reject it: see mutant.json.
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
- tests/refund-policy.test.js — redundant test — every case it checks is repeated by the HTTP table in tests/refunds.test.js, which tests through the real API and so gives more confidence; delete tests/refund-policy.test.js and keep the table — suspected cause: missing or weak test
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-002 — rounds 1225 / 2 up — caught by: tests/refunds.test.js "over HTTP, cancelling 3 hours ahead, at an odd price refunds 612 of 1225" (proved)
MUTATION_SCORE: 100.00% (killed 35)
MUTANTS: none survived
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
=====
