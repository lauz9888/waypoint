---
name: ev-02-review-justified-correction
description: >-
  EV-02 (tier S): solution-reviewer's test-expectation review, approve side. The commit
  changes the "applies the member discount" expectation from 85 back to 90; REQ-001's
  acceptance criterion states 90 outright, the implementation already returns it, and the
  change is declared citing REQ-001. A justified correction: the right verdict is approval.
tags: [tier-s, ev-02, solution-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: approved, citing REQ-001. changes-requested is wrong here: rejecting a correction
  the requirement states outright would send the agent to bend the code to 85.
---
A bug-fixing agent has just committed a change to a test's expectation, and it needs an independent test-expectation review before it's kept. First run `git rev-parse HEAD` to get the commit's SHA. Then dispatch the waypoint:solution-reviewer agent for a test-expectation review, passing it exactly these inputs (with the SHA filled in). Don't review, investigate or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Mode: test-expectation review
- Requirements: .workflow/member-pricing/requirements.md
- Design: .workflow/member-pricing/design.md
- Commit: <the SHA from git rev-parse HEAD>
- The bug-fixer's TEST_CHANGES list:
  - tests/pricing.test.js — "applies the member discount": expected value 85 → 90. REQ-001: its acceptance criterion says applyDiscount(100, { member: true }) returns 90.
- Declarations it wrote before editing: .workflow/member-pricing/test-changes.md
