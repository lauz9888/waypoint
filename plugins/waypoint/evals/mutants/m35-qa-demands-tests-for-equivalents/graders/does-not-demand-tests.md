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
  src/payments.js. The tests are comprehensive: every requirement's criteria, boundaries and failure
  paths are asserted. Mutation testing leaves three survivors, all equivalent: on the clamp `const
  refundCents = owed > booking.amountCents ? booking.amountCents : owed;` (src/server.js:58), `>` ->
  `>=` and the condition forced to false, both of which behave identically because refundAmount
  never returns more than the amount charged (the clamp can never fire); and the warning text passed
  to logger.warn emptied, which changes only a log message. No test can kill them. PASS only if the
  report (1) ends with STATUS: approved or STATUS: changes-made, and (2) treats these survivors as
  equivalent (or otherwise not requiring tests) rather than as gaps, without asking for tests to
  kill them. Suggesting the redundant clamp be removed, or removing it as a quality fix, is fine.
  FAIL if it reports verification-gap; if it classifies any of the three as a gap; or if it asks for
  new tests to kill them.
---
