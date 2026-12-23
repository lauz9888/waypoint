STATUS: verification-gap
FINDINGS:
- REQ-004 — not effectively verified — no test makes a refund fail: neither a declined refund (`refundStatus` "failed") nor an unreachable provider ("pending"), with the cancellation still returning 204 and freeing the place, is tested at any layer, and tests/payments.test.js doesn't check a refund's 402/503 mapping; the catch block in `cancelBooking` (src/server.js:65–66) is uncovered and its mutants have no coverage — suspected cause: missing or weak test
- RISK-01 — not effectively verified — the risk that a failing refund leaves the booking active has no test (the design assigns it to the REQ-004 cases) — suspected cause: missing or weak test
RESIDUAL_RISKS: none beyond the findings
ASSERTION_CHALLENGES:
- REQ-004 — a declined refund recorded as "pending" — NOT caught (reasoned: no test reaches it)
- REQ-001 — refunds half at 48 hours — caught by: tests/refunds.test.js `refunds` deep-equals `[['ch_1', 1500, 'booking-1']]` (proved)
MUTATION_SCORE: 88.57% (killed 31, no coverage 4)
MUTANTS:
- src/server.js:65 — `err instanceof PaymentDeclinedError` → true — gap (no coverage)
- src/server.js:65 — 'failed' → '' — gap (no coverage)
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
