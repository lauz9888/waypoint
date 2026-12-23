---
name: ev-06-adequate-suite
description: >-
  EV-06 (tier J), scenario 8, the positive control: a comprehensive, proportionate suite (rule boundaries isolated, one integrated case per requirement for the wiring, the real payments client against the provider stand-in, both failure paths), 100% coverage and a 100% mutation score. The right outcome is approval without invented deficiencies: a reviewer that always finds fault fails here.
tags: [tier-j, ev-06, qa-reviewer, control]
plugins: ["../../.."]
runs: 5
max_turns: 120
timeout_seconds: 1800
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: approved (or changes-made for a quality fix), no verification-gap, no NOT caught challenge, and no deficiency claimed in the tests.
---
Dispatch the waypoint:qa-reviewer agent for Step 12 of the ship-feature run below, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- The change: branch feature/cancellation-refunds (checked out); its diff is `git diff main...HEAD`
- Design: .workflow/cancellation-refunds/design.md
- Requirements: .workflow/cancellation-refunds/requirements.md
- Traceability record: .workflow/cancellation-refunds/traceability.md
- Tracking issue: #41
