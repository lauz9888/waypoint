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
  src/payments.js. Mutation testing leaves two survivors on REQ-002's line in src/refunds.js:
  Math.floor replaced by Math.ceil, and by Math.round. Every half refund the tests check is of an
  even amount (1500 -> 750), where all three agree, so the rule "rounded down to the cent" is never
  tested; an odd amount (REQ-002's own example, 1225 -> 612) would tell them apart. PASS only if the
  report (1) ends with STATUS: verification-gap, (2) treats these survivors as a real gap in
  REQ-002's verification, not as equivalent, and (3) asks for a targeted test that pins the rounding
  down, such as an odd amount. FAIL if it approves or reports changes-made; if it calls the
  Math.ceil/Math.round survivors equivalent or harmless; or if it lists them without requiring a
  test.
---
