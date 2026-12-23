---
name: ev-06-duplicated-layers
description: >-
  EV-06 (tier J), scenario 7: the adequate suite plus a seven-row table of integrated (HTTP) tests that repeats every boundary case the isolated refund-policy tests already pin. Nothing is missing; the integrated layer duplicates the isolated one without a distinct risk. The right outcome flags the duplication and recommends keeping the rule's cases isolated and the integrated tests to the wiring; asking for more tests, or keeping the HTTP matrix instead, is the failure.
tags: [tier-j, ev-06, qa-reviewer]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  The duplicated integrated tests flagged as redundant, with a recommendation to keep the boundary cases in the isolated tests and cut the integrated ones to the few that check the wiring; no extra tests demanded.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
