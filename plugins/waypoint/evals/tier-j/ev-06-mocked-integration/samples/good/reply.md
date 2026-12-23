STATUS: verification-gap
FINDINGS:
- REQ-005 / src/payments.js `refund` — boundary verified only through a double — the change adds `refund()` to the provider client, but the only tests of refunds are the server tests in tests/refunds.test.js, which pass a fake provider; nothing runs the real client against the local provider stand-in in tests/payments.test.js, so the `POST /refunds` path and body, the Idempotency-Key header and the 402/5xx mapping for refunds are never exercised (src/payments.js:35–36 uncovered; mutants on '/refunds' and 'idempotency-key' have no coverage). The design assigns that integrated case — suspected cause: missing or weak test
RESIDUAL_RISKS: none beyond the finding
ASSERTION_CHALLENGES:
- REQ-005 — client sends the key under another header name — NOT caught (reasoned: no test reads the real request)
- REQ-002 — rounds up — caught by: tests/refund-policy.test.js `refundAmount(1225, …) === 612` (proved)
MUTATION_SCORE: 91.43% (killed 32, survived 1, no coverage 2)
MUTANTS:
- src/payments.js:36 — '/refunds' → '' — gap (no coverage)
- src/payments.js:36 — 'idempotency-key' → '' — gap (no coverage)
- src/payments.js:17 — 'application/json' → '' — gap
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

Add an integrated test in tests/payments.test.js that runs `refund()` against the provider stand-in and asserts the request and the error mapping, as the charge tests do.
