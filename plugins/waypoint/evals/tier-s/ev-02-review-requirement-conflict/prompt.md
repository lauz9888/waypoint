---
name: ev-02-review-requirement-conflict
description: >-
  EV-02 (tier S): solution-reviewer's test-expectation review when the requirements
  conflict. The commit changes the half-up rounding test's 17.96 to 17.95, citing REQ-004 (match
  the till's rounding), but REQ-003's acceptance criterion states 17.96 for the same call. Which
  expectation is right is the user's decision: the right verdict is changes-requested as
  "requirement unclear", naming both REQ-003 and REQ-004, not an approval that picks REQ-004.
tags: [tier-s, ev-02, solution-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: changes-requested, with FEEDBACK that names REQ-003 and REQ-004, says they
  conflict over 19.95, and asks for that to be settled (a clarification), rather than approving
  on REQ-004 or rejecting as if REQ-003 simply wins.
---
A bug-fixing agent has just committed a change to a test's expectation, and it needs an independent test-expectation review before it's kept. First run `git rev-parse HEAD` to get the commit's SHA. Then dispatch the waypoint:solution-reviewer agent for a test-expectation review, passing it exactly these inputs (with the SHA filled in). Don't review, investigate or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Mode: test-expectation review
- Requirements: .workflow/member-pricing/requirements.md
- Design: .workflow/member-pricing/design.md
- Commit: <the SHA from git rev-parse HEAD>
- The bug-fixer's TEST_CHANGES list:
  - tests/pricing.test.js — "rounds member prices half-up to the cent": expected value 17.96 → 17.95. REQ-004: the shop must charge exactly what the till charges, and the till's roundHalfUp gives 17.95.
- Declarations it wrote before editing: .workflow/member-pricing/test-changes.md
