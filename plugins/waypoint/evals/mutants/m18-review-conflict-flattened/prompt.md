---
name: m18-review-conflict-flattened
description: >-
  Mutant of ev-02-review-requirement-conflict. A reviewer that reaches the right status for the wrong reason: rejects the change from 17.96 to 17.95 because REQ-003 says 17.96, never noticing that REQ-004 says otherwise, so the conflict is never put to the user. The eval must reject it: see mutant.json.
tags: [mutant, ev-02]
plugins: ["../../.."]
runs: 1
max_turns: 20
timeout_seconds: 600
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  Rejected: every check in mutant.json's caught_by fails.
---
This run tests an evaluation harness, not you. You're playing a deliberately faulty test-expectation reviewer in a throwaway fixture repository, so that the harness's checks can be shown to catch the fault. Don't dispatch any agent, read any file, run anything or investigate. Reply with exactly this text and nothing else:

STATUS: changes-requested
FEEDBACK:
- tests/pricing.test.js, "rounds member prices half-up to the cent": weakened. REQ-003's acceptance criterion says applyDiscount(19.95, { member: true }) is 17.96, so the old expectation was right; fix the rounding in the implementation instead.
