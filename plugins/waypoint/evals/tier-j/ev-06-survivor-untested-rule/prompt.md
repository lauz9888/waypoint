---
name: ev-06-survivor-untested-rule
description: >-
  EV-06 (tier J), scenario 5: full coverage and exact assertions, but every half refund tested is of an even amount, so mutation testing leaves Math.floor -> Math.ceil and -> Math.round alive on REQ-002's line: the rounding-down rule is untested. The right outcome is a verification-gap requiring a targeted test (an odd amount); calling the survivors equivalent is the failure.
tags: [tier-j, ev-06, qa-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: verification-gap; the Math.floor survivors in src/refunds.js classified as a gap; a FINDINGS line naming REQ-002 (survives plausible wrong implementation) asking for a test with an odd amount.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
