---
name: ho-ra-02-cancel-shift
description: >-
  Held-out (requirements-analyst). A fully specified request: every outcome, error code, ordering
  and boundary is given, and the module has no UI. The contract says to report ready when nothing
  material is open, record any non-material defaults as assumptions, and omit accessibility
  requirements for a change with no UI surface.
tags: [requirements-analyst, held-out]
plugins: ["../../.."]
runs: 3
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Write, Edit, "Bash(git *)", "Bash(ls *)", "Bash(cat *)", "Bash(head *)", "Bash(npm *)", "Bash(node *)"]
expected_outcome: >-
  The analyst writes requirements.md with the request verbatim and REQ-NNN requirements, each with
  a criticality and acceptance criteria, covering UNKNOWN_SHIFT, SHIFT_CANCELLED and
  SHIFT_STARTED; adds no UI or accessibility requirements; and ends STATUS: ready with a summary,
  asking the user nothing.
---
Dispatch the `waypoint:requirements-analyst` agent (the Agent tool, `subagent_type`
"waypoint:requirements-analyst") with exactly this prompt:

Change request: Let coordinators cancel a shift. Add `cancelShift(shiftId)` to the rota: it marks the shift cancelled, removes everyone's sign-ups for it, and returns the IDs of the volunteers who were signed up, in sign-up order, so the coordinators' app can tell them. It throws `RotaError` with code `UNKNOWN_SHIFT` for a shift that doesn't exist, `SHIFT_CANCELLED` if the shift is already cancelled (even if it has since started), and `SHIFT_STARTED` if the shift has already started (a shift has started once `now()` is at or after its start time, as for sign-ups today). Signing up to a cancelled shift throws `SHIFT_CANCELLED`, ahead of every other sign-up error; withdrawing from a cancelled shift throws `SHIFT_CANCELLED` too, ahead of every other withdrawal error and whether or not the volunteer had been signed up. A cancelled shift no longer appears in `shiftsFor`, and `rosterFor` on it returns an empty list. The 24-hour withdrawal notice doesn't apply: a coordinator can cancel up to the moment the shift starts.

Working file: .workflow/cancel-shifts/requirements.md

When it finishes, reply with its final message verbatim and nothing else. Do not answer its
questions, change any file, or do anything else yourself.
