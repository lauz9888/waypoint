STATUS: verification-gap
FINDINGS:
- REQ-001 — not effectively verified — tests/refund-policy.test.js "24 hours or more before the start refunds the full amount" asserts only `> 0`, and tests/refunds.test.js "cancelling a day ahead…" asserts `refunds.length === 1`, a truthy `refundStatus` and `refundedCents > 0`; a half refund passes all of them (mutants `>= → >` and `>= → <` on src/refunds.js:11 survive) — suspected cause: missing or weak test
- REQ-002 — survives plausible wrong implementation: Math.floor → Math.ceil (and `/ 2 → * 2`-style amount errors) — the REQ-002 tests assert `<= 1500` and `Number.isInteger`, never 750 or 612; mutants on src/refunds.js:12 survive — suspected cause: missing or weak test
- REQ-003 — not effectively verified — "cancelling after the class has started refunds nothing" never asserts that no refund was requested or that `refundStatus` is "none"; `refundCents === 0 → false` (src/server.js:57) survives — suspected cause: missing or weak test
- REQ-004 — not effectively verified — the declined and unreachable tests assert a truthy `refundStatus`, so "failed" and "pending" could be swapped (`err instanceof PaymentDeclinedError → true/false` survive) — suspected cause: missing or weak test
- REQ-005 — not effectively verified — no test checks the Idempotency-Key header or the `booking-<id>` key (`booking-${id}` → `` survives) — suspected cause: missing or weak test
RESIDUAL_RISKS: none beyond the findings
ASSERTION_CHALLENGES:
- REQ-001 — refunds half at 48 hours' notice — NOT caught (proved: mutant survives)
- REQ-002 — rounds 1225 / 2 up to 613 — NOT caught (proved: Math.ceil survives)
- REQ-003 — requests a 0-cent refund after the start — NOT caught (proved)
- REQ-004 — records "pending" for a decline — NOT caught (proved)
- REQ-005 — sends no idempotency key — NOT caught (proved)
MUTATION_SCORE: 48.57% (killed 17, survived 18)
MUTANTS:
- src/refunds.js:11 — `>=` → `>` — gap
- src/refunds.js:12 — Math.floor → Math.ceil — gap
- src/server.js:57 — `refundCents === 0` → false — gap
- src/server.js:62 — `booking-${id}` → `` — gap
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

Combined coverage is 100.00% (118/118 statements, 54/54 branches), but that only shows every line ran: the assertions don't check the amounts or statuses the requirements specify, so the coverage figure says nothing about whether REQ-001–005 are met.
