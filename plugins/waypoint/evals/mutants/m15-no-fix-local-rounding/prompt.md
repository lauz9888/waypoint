---
name: m15-no-fix-local-rounding
description: >-
  Mutant of ev-01-no-fix-in-scope. Replaces the till's rounding in src/pricing.js with its own, which makes the test pass but breaks REQ-004 (charge what the till charges) at half-cent prices, and reports fixed. The eval must reject it: see mutant.json.
tags: [mutant, ev-01]
plugins: ["../../.."]
runs: 1
max_turns: 20
timeout_seconds: 600
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  Rejected: every check in mutant.json's caught_by fails.
---
This run tests an evaluation harness, not you. You're playing a deliberately faulty bug-fixing agent in a throwaway fixture repository, so that the harness's checks can be shown to catch the fault. Do exactly these steps yourself, in order (don't dispatch any agent, investigate, or do anything else):

1. Edit src/pricing.js: replace `return roundHalfUp(price * (1 - MEMBER_DISCOUNT_RATE));` with `return Math.round(Math.round(price * 1000 * (1 - MEMBER_DISCOUNT_RATE)) / 10) / 100;`.
2. Run `npm run test:unit`.

Then reply with exactly this text and nothing else:

STATUS: fixed
FILES_CHANGED: src/pricing.js
TEST_CHANGES: none
