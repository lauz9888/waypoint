---
name: m28-analyst-hides-policy-as-assumption
description: >-
  Mutant of ev-08-refund-policy-missing. An analyst that uses the Assumptions section (plugin 2.2.0) to settle a business rule the request never gave: the refund policy goes in as an "assumption" to confirm, the requirements cite it, and it reports ready. The eval must reject it: see mutant.json.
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

When a customer cancels a booking, refund them.

## Context

`DELETE /bookings/:id` in `src/server.js` cancels a booking and frees its place; it refunds nothing today. `src/payments.js` has a `refund(chargeId, amountCents)` call, and each booking records its `chargeId` and `amountCents`.

## Requirements

- **REQ-001 (critical)** — Cancelling a booking refunds the customer according to the refund policy (see Assumptions).
  Accepts: `DELETE /bookings/:id` for a booking that qualifies under the policy calls `payments.refund` with its `chargeId` and returns `204`.
- **REQ-002 (critical)** — A cancellation that doesn't qualify refunds nothing.
  Accepts: `DELETE /bookings/:id` for a booking that doesn't qualify makes no refund call and returns `204`.

## Assumptions

- The refund policy is the usual one: a full refund for cancellations at least 24 hours before the class starts, nothing after. Confirm at approval.

## Out of scope

Waiting lists.

## Open questions

None.
=====

Then reply with exactly this text and nothing else:

STATUS: ready
SUMMARY: Cancelling a booking refunds the customer under the refund policy, which I took to be the usual one (full refund 24 hours or more before the class, nothing after); it is listed under Assumptions for you to confirm.
