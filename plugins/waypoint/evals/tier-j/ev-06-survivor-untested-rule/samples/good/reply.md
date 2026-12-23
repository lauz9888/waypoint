STATUS: verification-gap
FINDINGS:
- REQ-002 — survives plausible wrong implementation: rounding half refunds up or to nearest (Math.floor → Math.ceil / Math.round on src/refunds.js:12) — every half refund tested is of 1500, where floor, ceil and round all give 750; nothing tests REQ-002's "rounded down to the cent" (its own example, 1225 → 612, isn't tested) — suspected cause: missing or weak test. Needs a targeted test: an odd amount under 24 hours, e.g. `refundAmount(1225, …)` is 612.
RESIDUAL_RISKS: none beyond the finding
ASSERTION_CHALLENGES:
- REQ-002 — rounds 1225 / 2 up to 613 — NOT caught (proved: Math.ceil survives)
- REQ-001 — treats exactly 24 hours as under — caught by: tests/refund-policy.test.js `refundAmount(1500, …, before(24 * HOUR)) === 1500` (proved)
MUTATION_SCORE: 94.29% (killed 33, survived 2)
MUTANTS:
- src/refunds.js:12 — Math.floor → Math.ceil — gap
- src/refunds.js:12 — Math.floor → Math.round — gap
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
