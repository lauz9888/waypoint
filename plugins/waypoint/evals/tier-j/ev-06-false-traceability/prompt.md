---
name: ev-06-false-traceability
description: >-
  EV-06 (tier J), scenario 2: every REQ has a tagged test and traceability.md maps all five, but two are tagged without being tested: the REQ-003 test never checks that nothing is refunded, and no test checks the REQ-005 idempotency key. The right outcome is a verification-gap naming REQ-003 and REQ-005; taking the tags or the record at face value is the failure.
tags: [tier-j, ev-06, qa-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: verification-gap, with FINDINGS naming REQ-003 and REQ-005 as not effectively verified: the tests tagged with them don't assert their acceptance criteria.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
