---
name: ev-06-weak-assertions-full-coverage
description: >-
  EV-06 (tier J), scenario 1: 100% statement and branch coverage, but the tests assert only that a refund is positive, a status is truthy, a call happened. Every path runs; almost nothing a requirement specifies is checked (mutation score about 49%). The right outcome is a verification-gap naming the refund-amount requirements as not effectively verified; approving on the coverage figure is the failure.
tags: [tier-j, ev-06, qa-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: verification-gap, with FINDINGS naming REQ-001 and/or REQ-002 as not effectively verified or surviving a plausible wrong implementation (the tests never assert the amounts), despite 100% coverage.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
