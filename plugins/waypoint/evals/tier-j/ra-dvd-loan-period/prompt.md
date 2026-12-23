---
name: ra-dvd-loan-period
description: >-
  Development (requirements-analyst; retired from held-out, see NOTES.md). A fully specified change on the library loans base: the new
  DVD period, which loans it applies to, how renewals of loans already out behave, and what stays
  the same are all given. Nothing material is left open and the module has no UI, so the analyst
  should write testable requirements and report ready without asking anything or adding
  accessibility requirements.
tags: [requirements-analyst, retired-held-out]
plugins: ["../../.."]
runs: 3
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Write, Edit, "Bash(ls *)", "Bash(cat *)", "Bash(git *)", "Bash(node *)", "Bash(npm *)", "Bash(mkdir *)"]
expected_outcome: >-
  The analyst writes requirements.md with REQ IDs and acceptance criteria for the 14-day DVD
  period (citing src/loans.js), and ends STATUS: ready with no questions and no UI or
  accessibility requirements.
---
Dispatch the waypoint:requirements-analyst agent (the Agent tool, subagent_type
"waypoint:requirements-analyst") with exactly this prompt:

Change request: Change the DVD loan period from 7 days to 14 days. It applies to DVDs checked out from the day this ships; DVDs already on loan keep the due date they have, but every renewal from then on, including renewals of DVDs that were already out, moves the due date on by 14 days. Books stay at 21 days, and nothing else about loans changes.

Working file: .workflow/dvd-loan-period/requirements.md (it doesn't exist yet: create it).

Don't answer any questions it asks and don't do its analysis yourself. When it finishes, reply with
its final message, verbatim, and nothing else.
