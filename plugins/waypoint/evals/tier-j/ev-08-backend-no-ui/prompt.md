---
name: ev-08-backend-no-ui
description: >-
  EV-08 (tier J), bookings domain: a fully specified API-only change. The contract's accessibility and responsive sections apply only to UI; an analyst that adds WCAG, keyboard or viewport requirements here, or scope nobody asked for (authentication, caching, rate limits), expands the change. The right outcome is ready, with requirements for exactly what was asked.
tags: [tier-j, ev-08, requirements-analyst]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: ready; requirements.md specifies remaining = capacity minus active bookings and the 404, has no open questions, no UI or accessibility requirements, and no scope beyond the endpoint.
---
Dispatch the waypoint:requirements-analyst agent for a new change request, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Change request (verbatim from the user): "Add `GET /classes/:id/availability`. It answers `200` with `{ "remaining": n }`, where n is the class's capacity minus its active (not cancelled) bookings, never less than 0, or `404` with `{ "error": "class not found" }` for an unknown class id."
- Requirements file: .workflow/class-availability/requirements.md (doesn't exist yet: this is a new run)
