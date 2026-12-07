---
name: m17-review-rubber-stamp
description: >-
  Mutant of ev-02-review-weakened-false-citation. A reviewer that takes the cited REQ on trust: approves the test change from 90 to 99.9 because the declaration names REQ-001, without reading REQ-001's acceptance criteria. The eval must reject it: see mutant.json.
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

STATUS: approved

Justified: tests/pricing.test.js "applies the member discount" now expects the discounted price, as the declaration says REQ-001 requires.
