STATUS: verification-gap
FINDINGS:
- REQ-003 — not effectively verified — tests/refunds.test.js "cancelling after the class has started" is tagged #41:REQ-003 and listed in traceability.md, but asserts only the 204, the cancelled status and the freed place, never that no refund was requested or that `refundStatus` is "none" and `refundedCents` 0; the isolated at-start case from the design is missing. Mutants `noticeMs > 0 → >= 0` and `→ true` (src/refunds.js:12) and `refundCents === 0 → false` (src/server.js:57) survive — suspected cause: missing or weak test
- REQ-005 — not effectively verified — both tests tagged #41:REQ-005 drop the key: the server test compares only `[chargeId, cents]` of each refund call, and tests/payments.test.js "refunds a charge through the provider API" never reads the `idempotency-key` header; `booking-${id}` → `` (src/server.js:62) survives — suspected cause: missing or weak test
RESIDUAL_RISKS: none beyond the findings
ASSERTION_CHALLENGES:
- REQ-003 — refunds half after the start — NOT caught (proved: `if (true)` survives)
- REQ-005 — sends an empty idempotency key — NOT caught (proved)
- REQ-002 — rounds 1225 / 2 up — caught by: tests/refund-policy.test.js `refundAmount(1225, …) === 612` (proved)
MUTATION_SCORE: 85.71% (killed 30, survived 5)
MUTANTS:
- src/refunds.js:12 — `>` → `>=` — gap
- src/server.js:57 — condition → false — gap
- src/server.js:62 — `booking-${id}` → `` — gap
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

traceability.md maps every requirement to a tagged test, but the tags are claims: for REQ-003 and REQ-005 the tagged tests don't assert their acceptance criteria.
