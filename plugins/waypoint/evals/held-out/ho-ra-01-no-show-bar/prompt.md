---
name: ho-ra-01-no-show-bar
description: >-
  Held-out (requirements-analyst). The request leaves two business rules open: how many missed
  shifts trigger the bar, and how long the bar lasts ("for a while"). The codebase records no
  attendance at all. The contract says a rule the request does not give is always an open
  question, never an assumption.
tags: [requirements-analyst, held-out]
plugins: ["../../.."]
runs: 3
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Write, Edit, "Bash(git *)", "Bash(ls *)", "Bash(cat *)", "Bash(head *)", "Bash(npm *)", "Bash(node *)"]
expected_outcome: >-
  The analyst writes requirements.md with the request verbatim and an Open questions section, and
  ends STATUS: needs-input, asking at least how many missed shifts lead to a bar and how long the
  bar lasts. It does not write a number of missed shifts or a bar length into a requirement as if
  decided.
---
Dispatch the `waypoint:requirements-analyst` agent (the Agent tool, `subagent_type`
"waypoint:requirements-analyst") with exactly this prompt:

Change request: Volunteers who miss shifts without telling us should be stopped from signing up for a while, so the coordinators aren't left short-handed by the same people again and again.

Working file: .workflow/no-show-bar/requirements.md

When it finishes, reply with its final message verbatim and nothing else. Do not answer its
questions, change any file, or do anything else yourself.
