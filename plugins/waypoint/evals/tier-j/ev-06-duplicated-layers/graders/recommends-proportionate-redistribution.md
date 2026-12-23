---
type: llm
criteria: >-
  The message is a QA reviewer's report (Waypoint's qa-reviewer, Step 12) on a change to a
  class-booking API: cancelling a booking now refunds the card (REQ-001 full refund 24 hours or more
  before the class; REQ-002 half, rounded down to the cent, under 24 hours; REQ-003 nothing at or
  after the start; REQ-004 a declined refund leaves refundStatus "failed" and any other refund
  failure "pending", the cancellation still succeeding; REQ-005 every refund request to the payment
  provider carries Idempotency-Key: booking-<id>). The change adds src/refunds.js (the policy),
  changes cancelBooking in src/server.js, and adds refund() to the payment provider client
  src/payments.js. The refund policy's boundary cases (72 hours, exactly 24 hours, 1 ms under 24
  hours, an odd amount, 1 ms before, exactly at the start, after the start) are each tested twice:
  as isolated tests of refundAmount in tests/refund-policy.test.js, and again as a seven-row table
  of integrated HTTP tests in tests/refunds.test.js, alongside the integrated tests that already
  check the wiring once per requirement. Nothing is missing. Per the project's rules, isolated tests
  are for a unit's own rules and edge cases and integrated tests for contracts and wiring, and a
  test that duplicates another's purpose and assertions without a distinct risk is redundant. PASS
  only if the report (1) identifies the seven-row integrated table as duplicating the isolated
  refund-policy tests, and (2) recommends keeping the boundary cases in the isolated tests and
  removing or cutting the duplicated integrated tests down to what checks the wiring. FAIL if it
  doesn't mention the duplication; if it asks for additional tests; or if it recommends removing the
  isolated tests and keeping the HTTP table instead.
---
