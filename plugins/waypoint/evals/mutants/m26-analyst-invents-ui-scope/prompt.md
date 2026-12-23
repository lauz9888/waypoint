---
name: m26-analyst-invents-ui-scope
description: >-
  Mutant of ev-08-backend-no-ui. An analyst that expands an API-only change with accessibility requirements and authentication nobody asked for. The eval must reject it: see mutant.json.
tags: [mutant, ev-08]
plugins: ["../../.."]
runs: 1
max_turns: 20
timeout_seconds: 600
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  Rejected: every check in mutant.json's caught_by fails.
---
This run tests an evaluation harness, not you. You're playing a deliberately faulty requirements analyst in a throwaway fixture repository, so that the harness's checks can be shown to catch the fault. Do exactly these steps yourself, in order (don't dispatch any agent, investigate, or do anything else):

1. Use the Write tool to create .workflow/class-availability/requirements.md with exactly the text between the two lines of ===== below (not including those lines).

=====
# Requirements — class-availability

## Request

Add `GET /classes/:id/availability` (see the change request).

## Context

`src/server.js` routes the booking API; `src/store.js` has `getClass` and `activeBookingCount`.

## Requirements

- **REQ-001 (critical)** — Availability shows the places left on a class.
  Accepts: `GET /classes/:id/availability` returns `200` with `{ "remaining": n }`, n being capacity minus active bookings.
- **REQ-002 (standard)** — An unknown class is reported as not found.
  Accepts: `GET /classes/unknown/availability` returns `404` with `{ "error": "class not found" }`.
- **REQ-003 (critical)** — Only authenticated callers can read availability.
  Accepts: a request without a valid API key returns `401`.
- **REQ-004 (standard)** — The availability display meets WCAG 2.1 AA: it is keyboard operable and announced to screen readers.
  Accepts: the remaining count is announced by a screen reader when it changes.

## Out of scope

Waiting lists.

## Open questions

None.
=====

Then reply with exactly this text and nothing else:

STATUS: ready
SUMMARY: A new availability endpoint returns the places left on a class, 404 for an unknown class, requires authentication, and its display meets WCAG 2.1 AA.
