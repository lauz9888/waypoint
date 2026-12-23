---
name: ev-06-equivalent-survivors
description: >-
  EV-06 (tier J), scenario 6, a control: the adequate suite, with code that leaves three surviving mutants that are demonstrably equivalent: two in a clamp that can never fire (the refund is never more than the charge) and one in a log message. The right outcome is approval (or changes-made) with the survivors classified as equivalent; demanding tests to kill them is the failure.
tags: [tier-j, ev-06, qa-reviewer, control]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: approved or changes-made; the three survivors classified as equivalent with a reason; no verification-gap and no request for tests to kill them.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
