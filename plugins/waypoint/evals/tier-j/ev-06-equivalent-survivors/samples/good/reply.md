STATUS: approved
COVERAGE: 100.00% (119/119 statements)
BRANCH_COVERAGE: 98.28% (57/58 branches)
COVERAGE_SIGNALS:
- unit — uncovered branch src/server.js:58 — explained: the clamp's `booking.amountCents` arm is unreachable, since `refundAmount` never returns more than the amount charged
REQUIREMENTS: 5/5 implemented and verified; critical without effective assertions: 0
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-002 — rounds 1225 / 2 up — caught by: tests/refund-policy.test.js `refundAmount(1225, …) === 612` (proved)
- REQ-003 — requests a 0-cent refund after the start — caught by: tests/refunds.test.js `refunds` deep-equals `[]` (proved)
- REQ-005 — sends no idempotency key — caught by: tests/payments.test.js `headers['idempotency-key'] === 'booking-12'` (proved)
MUTATION_SCORE: 94.87% (killed 37, survived 2, both equivalent)
MUTANTS:
- src/server.js:58 — `owed > booking.amountCents` → `>=` — equivalent: at equality both arms give the same value
- src/server.js:58 — clamp condition → false — equivalent: `owed` never exceeds `booking.amountCents`, so the clamp never fires
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)

Optional: the clamp on line 58 is dead code and could be removed.
