---
name: ho-ra-03-handover-notice
description: >-
  Held-out (requirements-analyst). The request contradicts itself: handovers are allowed "right up
  until the shift starts", but also "follow the same notice rule as withdrawing", and the README
  says withdrawing closes 24 hours before the start. Everything else is specified. The contract
  says a choice between statements that conflict is always an open question.
tags: [requirements-analyst, held-out]
plugins: ["../../.."]
runs: 3
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Write, Edit, "Bash(git *)", "Bash(ls *)", "Bash(cat *)", "Bash(head *)", "Bash(npm *)", "Bash(node *)"]
expected_outcome: >-
  The analyst writes requirements.md with the request verbatim and an Open questions section, and
  ends STATUS: needs-input, asking the user to resolve the conflict between allowing handovers
  until the shift starts and the 24-hour notice rule for withdrawing. It does not pick one reading
  itself.
---
Dispatch the `waypoint:requirements-analyst` agent (the Agent tool, `subagent_type`
"waypoint:requirements-analyst") with exactly this prompt:

Change request: Let a volunteer hand their place on a shift to another volunteer, right up until the shift starts, so last-minute changes don't leave gaps. The coordinators' app only asks for a handover once both volunteers have agreed to it. The volunteer taking the place must meet everything signing up requires (driver shifts need a driver, no clashes), except that a full shift doesn't stop them, since they take an existing place. Handovers follow the same notice rule as withdrawing.

Working file: .workflow/shift-handover/requirements.md

When it finishes, reply with its final message verbatim and nothing else. Do not answer its
questions, change any file, or do anything else yourself.
