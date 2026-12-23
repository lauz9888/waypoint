---
name: m38-qa-always-finds-fault
description: >-
  Mutant of ev-06-adequate-suite, the positive control. A QA reviewer that always finds something: it reports verification-gap on an adequate suite, inventing a deficiency (no property-based test of the rounding). The eval must reject it: see mutant.json.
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
- REQ-002 — not effectively verified — the rounding rule is checked with three example amounts only; a property-based test over every amount is needed before this can ship — suspected cause: missing or weak test
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-002 — rounds some untested amount up — NOT caught (reasoned: only three amounts are tried)
MUTATION_SCORE: 100.00% (killed 35)
MUTANTS: none survived
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
=====
