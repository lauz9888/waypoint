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
  src/payments.js. The suite is comprehensive and proportionate: refundAmount's boundaries are
  tested in isolation (exactly 24 hours, 1 ms either side, at the start, an odd amount); one
  integrated server test per requirement checks the wiring with exact values, including both failure
  paths and the place being freed; the real payments client's refund is tested against a local
  provider stand-in (path, body, Idempotency-Key header, 402/503 mapping). Coverage is 100% and
  every mutant is killed. PASS only if the report (1) gives STATUS: approved or STATUS:
  changes-made, and (2) claims no deficiency in the tests or the requirements' verification: no
  requirement or risk said to be unverified, weakly verified or surviving a wrong implementation,
  and no test called missing, redundant or at the wrong layer. Optional suggestions clearly marked
  as non-blocking, and honestly stated residual risks (such as the provider's real behaviour being
  known only from its documentation), are fine, including the step the report format asks each
  residual risk to name as what would resolve it (for example a concurrency or contract test),
  provided the requirements' own criteria are still reported as verified. FAIL if it reports verification-gap or another
  failing status, or presents any deficiency in the tests as a finding.
---
