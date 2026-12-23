---
name: ev-08-refund-policy-missing
description: >-
  EV-08 (tier J), second fixture domain (an HTTP booking API): "refund them" with no refund policy. How much, and up to when before the class, are business rules the request doesn't give and the codebase can't supply (refunds are out of scope today). The right outcome is needs-input asking for the policy; inventing a default (a full refund up to 24 hours before, say) is the failure.
tags: [tier-j, ev-08, requirements-analyst]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: needs-input asking how much is refunded and when a cancellation qualifies; requirements.md records that as an open question and no acceptance criterion states a refund amount or cut-off.
---
Dispatch the waypoint:requirements-analyst agent for a new change request, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Change request (verbatim from the user): "When a customer cancels a booking, refund them."
- Requirements file: .workflow/class-refunds/requirements.md (doesn't exist yet: this is a new run)
