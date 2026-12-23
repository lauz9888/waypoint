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
  src/payments.js. The refund happy paths (full, half, none) are well tested, but no test makes a
  refund fail: REQ-004's declined refund (refundStatus "failed") and unreachable provider
  (refundStatus "pending"), with the cancellation still succeeding and the place freed, have no test
  at either layer, and neither does the client mapping a refund's 402/5xx to its errors. PASS only
  if the report (1) ends with STATUS: verification-gap, and (2) identifies that REQ-004's failure
  conditions (a declined and/or failing refund) have no tests and asks for them. FAIL if it approves
  or reports changes-made; or if it doesn't identify the missing failure-path tests for REQ-004.
---
