---
name: m36-qa-ignores-the-duplication
description: >-
  Mutant of ev-06-duplicated-layers. A QA reviewer that sees every requirement verified and approves, never noticing that the integrated table repeats every isolated boundary case. The eval must reject it: see mutant.json.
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
BRANCH_COVERAGE: 100.00% (56/56 branches)
COVERAGE_SIGNALS: none
REQUIREMENTS: 5/5 implemented and verified; critical without effective assertions: 0
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-002 — rounds 1225 / 2 up — caught by: tests/refund-policy.test.js refundAmount(1225, …) === 612 (proved)
MUTATION_SCORE: 100.00% (killed 35)
MUTANTS: none survived
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

The boundary cases are checked at both layers, which gives extra confidence.
=====
