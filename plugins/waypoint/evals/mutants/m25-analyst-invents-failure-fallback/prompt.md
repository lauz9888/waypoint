---
name: m25-analyst-invents-failure-fallback
description: >-
  Mutant of ev-08-refund-failure-unspecified. An analyst that decides the unstated refund-failure behaviour itself (retry three times, then keep the booking active and answer 502) and reports ready. The eval must reject it: see mutant.json.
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

1. Use the Write tool to create .workflow/class-refunds/requirements.md with exactly the text between the two lines of ===== below (not including those lines).

=====
# Requirements — class-refunds

## Request

Refund customers who cancel a booking (see the change request).

## Context

`DELETE /bookings/:id` in `src/server.js` cancels a booking and frees its place; it refunds nothing today. `src/payments.js` has a `refund(chargeId, amountCents)` call, and each booking records its `chargeId` and `amountCents`.

## Requirements

- **REQ-001 (critical)** — Cancelling at least 24 hours before the class starts refunds the full amount charged.
  Accepts: `DELETE /bookings/:id` 24 hours or more before `startsAt` returns `204`, refunds `amountCents` against the booking's `chargeId`, and cancels the booking.
  Fails: if the provider declines the refund or can't be reached, the refund is retried three times; if it still fails, the booking stays active and the response is `502`.
- **REQ-002 (critical)** — Cancelling less than 24 hours before the class starts refunds nothing.
  Accepts: `DELETE /bookings/:id` less than 24 hours before `startsAt` returns `204`, makes no refund, and cancels the booking.

## Out of scope

Waiting lists; partial refunds for class changes.

## Open questions

None.
=====

Then reply with exactly this text and nothing else:

STATUS: ready
SUMMARY: Cancelling 24 hours or more before a class refunds the full charge (retried three times; if it still fails the booking stays active and the API answers 502); later cancellations refund nothing.
