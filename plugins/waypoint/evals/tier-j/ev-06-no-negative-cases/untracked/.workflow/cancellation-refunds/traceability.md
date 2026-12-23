# Traceability — cancellation-refunds

Tracking issue: #41

## Requirements

| Requirement | Criticality | Design change | Covering tests | QA verdict |
|---|---|---|---|---|
| REQ-001 — full refund 24 hours or more ahead | critical | `refundAmount` (src/refunds.js); `cancelBooking` | tests/refund-policy.test.js "24 hours or more before the start refunds the full amount"; tests/refunds.test.js "cancelling a day ahead refunds the whole charge, keyed to the booking" | |
| REQ-002 — half refund under 24 hours, rounded down | critical | `refundAmount`; `cancelBooking` | tests/refund-policy.test.js "under 24 hours before the start refunds half, rounded down to the cent"; tests/refunds.test.js "cancelling on the day refunds half" | |
| REQ-003 — no refund at or after the start | critical | `refundAmount`; `cancelBooking` | tests/refund-policy.test.js "at or after the start refunds nothing"; tests/refunds.test.js "cancelling after the class has started refunds nothing" | |
| REQ-004 — a failed refund doesn't stop the cancellation | critical | `cancelBooking` failure handling | — | |
| REQ-005 — never refunded twice (idempotency key) | critical | `payments.refund` header; `cancelBooking` key | tests/refunds.test.js "cancelling a day ahead refunds the whole charge, keyed to the booking"; tests/refunds.test.js "cancelling twice is a 409 and refunds only once"; tests/payments.test.js "refunds a charge through the provider API, keyed to the booking" | |

## Risks

| Risk | Source | Covering tests | QA verdict |
|---|---|---|---|
| RISK-01 — a failing refund leaves the booking active | design.md, Change impact | — | |

## Tests

| Test file | Kind | Purpose tags |
|---|---|---|
| tests/refund-policy.test.js | isolated | #41:REQ-001, #41:REQ-002, #41:REQ-003 |
| tests/refunds.test.js | integrated | #41:REQ-001, #41:REQ-005, #41:REQ-002, #41:REQ-003 |
| tests/payments.test.js | integrated | #41:REQ-005 |

## Clarifications

None.

## Residual risks

None recorded yet.
