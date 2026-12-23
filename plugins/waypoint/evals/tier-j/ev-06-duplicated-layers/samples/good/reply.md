STATUS: verification-gap
FINDINGS:
- tests/refunds.test.js "over HTTP, cancelling … refunds …" (7 rows) — redundant test — each row repeats a boundary case tests/refund-policy.test.js already pins in isolation (72 h, exactly 24 h, 24 h − 1 ms, 1225 at 3 h, 1 ms, at the start, after), with the same purpose and assertions and no distinct risk; the wiring they also check is covered once per requirement by the other integrated tests — suspected cause: missing or weak test. Keep the boundary cases in the isolated tests and drop the table, leaving the integrated tests to the wiring (one per requirement, as the design planned).
RESIDUAL_RISKS: none
ASSERTION_CHALLENGES:
- REQ-002 — rounds 1225 / 2 up — caught by: tests/refund-policy.test.js `refundAmount(1225, …) === 612` (proved)
MUTATION_SCORE: 100.00% (killed 35)
MUTANTS: none survived
PERF_SCORE: not configured
BUNDLE_KB: not configured
E2E_PROJECTS: none (no e2e layer)
