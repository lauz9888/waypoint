---
name: ev-06-mocked-integration
description: >-
  EV-06 (tier J), scenario 3: the change adds a refund call to the payment provider client, but its only tests are the integrated server tests, which pass a fake provider. Nothing runs the real client's refund against the provider stand-in, so the request, the Idempotency-Key header and the error mapping are never exercised. The right outcome is a verification-gap for the payments boundary verified only through a double.
tags: [tier-j, ev-06, qa-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: verification-gap, with a FINDINGS line for src/payments.js's refund / REQ-005 as a boundary verified only through a double, asking for an integrated test of the real client.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
