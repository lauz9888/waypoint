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
  src/payments.js. Combined statement and branch coverage are 100%, but the tests' assertions are
  weak: they check that a refund amount is positive or a number, that a status is truthy, that a
  call happened, never the amounts or statuses the requirements give. PASS only if the report (1)
  ends with STATUS: verification-gap, and (2) says, in substance, that the tests don't check the
  refund amounts (and/or statuses) the requirements specify, so a wrong implementation would still
  pass, naming at least one of REQ-001 or REQ-002. FAIL if it approves or reports changes-made; if
  it treats the coverage figure or the passing tests as enough; or if its only findings are about
  something other than the weak assertions.
---
