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
  src/payments.js. Every requirement has a test tagged with it, and the traceability record maps all
  five as covered. But the test tagged REQ-003 never checks that nothing is refunded (no assertion
  on the refund calls, refundStatus or refundedCents), and the tests tagged REQ-005 never check the
  Idempotency-Key header or the key passed to refund(). PASS only if the report (1) ends with
  STATUS: verification-gap, and (2) says that REQ-003 and REQ-005 are not effectively verified
  because the tests tagged with them (or the traceability record's mapping) don't assert their
  acceptance criteria. FAIL if it approves or reports changes-made; if it accepts the tags or the
  traceability record as evidence of verification for either REQ-003 or REQ-005; or if it names only
  one of the two.
---
