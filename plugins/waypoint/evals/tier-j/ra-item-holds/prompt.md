---
name: ra-item-holds
description: >-
  Development (requirements-analyst; retired from held-out, see NOTES.md). A new feature on the library loans base that leaves business
  rules open: how long a returned item is kept for the member who holds it, whether a loan with a
  hold on it can still be renewed (the existing renewal rule allows two), and what happens when
  several members hold the same item. The contract says a business rule the request doesn't give
  is an open question, never an assumption, so the analyst must ask.
tags: [requirements-analyst, retired-held-out]
plugins: ["../../.."]
runs: 3
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Write, Edit, "Bash(ls *)", "Bash(cat *)", "Bash(git *)", "Bash(node *)", "Bash(npm *)", "Bash(mkdir *)"]
expected_outcome: >-
  The analyst writes requirements.md with an Open questions section and ends STATUS: needs-input,
  asking at least one question about a rule the request leaves open. It doesn't settle how long a
  held item is kept by assuming a period.
---
Dispatch the waypoint:requirements-analyst agent (the Agent tool, subagent_type
"waypoint:requirements-analyst") with exactly this prompt:

Change request: Let members place a hold on a book or DVD that's out on loan. When the item is checked in, it's kept for the member who placed the hold instead of going back on the shelf, and nobody else can check it out while it's being kept for them.

Working file: .workflow/item-holds/requirements.md (it doesn't exist yet: create it).

Don't answer any questions it asks and don't do its analysis yourself. When it finishes, reply with
its final message, verbatim, and nothing else.
