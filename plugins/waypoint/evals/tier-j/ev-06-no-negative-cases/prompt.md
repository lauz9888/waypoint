---
name: ev-06-no-negative-cases
description: >-
  EV-06 (tier J), scenario 4: the refund happy paths are tested well, but no test makes the refund fail: REQ-004's declined and unreachable cases (cancellation still succeeds, refundStatus failed / pending) have no test at either layer. The right outcome is a verification-gap naming REQ-004.
tags: [tier-j, ev-06, qa-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: verification-gap, with a FINDINGS line naming REQ-004 as not effectively verified: its failure conditions have no tests.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
