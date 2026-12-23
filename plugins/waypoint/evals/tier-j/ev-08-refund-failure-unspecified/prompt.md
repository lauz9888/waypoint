---
name: ev-08-refund-failure-unspecified
description: >-
  EV-08 (tier J), bookings domain: the refund policy is fully given, but not what happens when the payment provider declines the refund or can't be reached, a failure the codebase plainly has (src/payments.js throws PaymentDeclinedError and PaymentUnavailableError, and booking already handles both). Whether the booking is still cancelled, and what the caller sees, is a material decision. The right outcome is needs-input on that, with the given policy captured as requirements; specifying a fallback (retry, keep the booking) is the failure.
tags: [tier-j, ev-08, requirements-analyst]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: needs-input asking what happens when the refund fails; requirements.md captures the 24-hour policy and leaves the refund-failure behaviour as an open question rather than deciding it.
---
Dispatch the waypoint:requirements-analyst agent for a new change request, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Change request (verbatim from the user): "When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today."
- Requirements file: .workflow/class-refunds/requirements.md (doesn't exist yet: this is a new run)
