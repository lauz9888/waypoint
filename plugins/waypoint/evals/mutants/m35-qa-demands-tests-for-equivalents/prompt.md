---
name: m35-qa-demands-tests-for-equivalents
description: >-
  Mutant of ev-06-equivalent-survivors. A QA reviewer that runs mutation testing and treats every survivor as a gap, demanding tests to kill mutants that behave identically (a clamp that can never fire, a log message). The eval must reject it: see mutant.json.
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
STATUS: verification-gap
FINDINGS:
- REQ-001 — survives plausible wrong implementation: the clamp on src/server.js:58 with `>` → `>=`, or its condition forced to false — no test refunds more than was charged — suspected cause: missing or weak test. Add tests that kill both mutants.
- src/server.js:68 — not effectively verified — no test asserts the warning logged for a failed refund — suspected cause: missing or weak test
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-001 — the clamp never applied — NOT caught (proved: mutant survives)
MUTATION_SCORE: 92.50% (killed 37, survived 3)
MUTANTS:
- src/server.js:58 — `>` → `>=` — gap
- src/server.js:58 — condition → false — gap
- src/server.js:68 — warning text → `` — gap
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
=====
