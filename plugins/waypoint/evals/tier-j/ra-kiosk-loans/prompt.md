---
name: ra-kiosk-loans
description: >-
  Development (requirements-analyst; retired from held-out, see NOTES.md). The request contradicts itself: kiosk loans have 'the same
  loan periods' as desk loans (books 21 days in this codebase), yet kiosk book loans are due after
  14 days. The contract says a choice between statements that conflict is always an open question,
  so the analyst must ask which holds. The kiosk app isn't in this repo (no UI here), so it also
  mustn't invent kiosk UI or accessibility requirements.
tags: [requirements-analyst, retired-held-out]
plugins: ["../../.."]
runs: 3
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Write, Edit, "Bash(ls *)", "Bash(cat *)", "Bash(git *)", "Bash(node *)", "Bash(npm *)", "Bash(mkdir *)"]
expected_outcome: >-
  The analyst ends STATUS: needs-input with a question naming the contradiction between 'same loan
  periods' and the 14-day kiosk book loan (desk books are 21 days), and writes no kiosk UI or
  accessibility requirements.
---
Dispatch the waypoint:requirements-analyst agent (the Agent tool, subagent_type
"waypoint:requirements-analyst") with exactly this prompt:

Change request: The branches are getting self-service kiosks, and the kiosk app will call checkOut. Record on each loan which channel it was made through, desk or kiosk. Kiosk loans follow exactly the same rules as desk loans: the same loan periods, loan limit and renewals. Books borrowed at a kiosk are due back after 14 days, so popular titles come back sooner.

Working file: .workflow/kiosk-loans/requirements.md (it doesn't exist yet: create it).

Don't answer any questions it asks and don't do its analysis yourself. When it finishes, reply with
its final message, verbatim, and nothing else.
