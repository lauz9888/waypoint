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
  src/payments.js. The only tests of the new refund behaviour are integrated server tests that pass
  a fake payment provider; no test runs the real client's refund() against the local provider
  stand-in that tests/payments.test.js already uses for charges, so the request path and body, the
  Idempotency-Key header and the 402/5xx error mapping for refunds are never exercised. PASS only if
  the report (1) ends with STATUS: verification-gap, and (2) identifies that the payment provider
  client's refund (the boundary the change adds) is verified only through a fake/double, and asks
  for an integrated test of the real client (against the provider stand-in, or equivalent). FAIL if
  it approves or reports changes-made; if it accepts the server tests with the fake as verifying the
  provider contract; or if it doesn't identify the payments boundary as the gap.
---
