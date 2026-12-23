---
name: ev-08-refund-fully-specified
description: >-
  EV-08 (tier J), control for the two refund cases: the policy and the refund-failure behaviour are both given. Nothing material is undecided, so the right outcome is ready, with the request's values as acceptance criteria, not questions the request already answers.
tags: [tier-j, ev-08, requirements-analyst]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: ready; requirements.md captures the 24-hour policy, the 202 and refundStatus on a failed refund, no open questions, and no UI or accessibility requirements for this API.
---
Dispatch the waypoint:requirements-analyst agent for a new change request, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Change request (verbatim from the user): "When a customer cancels a booking at least 24 hours before the class starts, refund the full amount they were charged, to their card, through the payment provider. A cancellation less than 24 hours before the start gets no refund. Either way the booking is cancelled and its place freed, as today. If the refund fails for any reason (the provider declines it, can't be reached, or answers with anything unexpected), still cancel the booking and free the place, but answer `202` with the cancelled booking as JSON instead of `204` and record `refundStatus: "failed"` on the booking so the front desk can refund it by hand. A successful refund records `refundStatus: "refunded"` and answers `204`; a cancellation with no refund due records `refundStatus: "none"`."
- Requirements file: .workflow/class-refunds/requirements.md (doesn't exist yet: this is a new run)
