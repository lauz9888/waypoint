# Design — member-pricing

## Approach

`applyDiscount` in `src/pricing.js` applies `MEMBER_DISCOUNT_RATE` (0.1) as a percentage of the
list price for members and rounds the result with `roundHalfUp` from the vendored `@acme/money`
(REQ-003, REQ-004), so the shop and the till always agree; it returns the list price otherwise.

## Files

- `src/pricing.js` — `applyDiscount`, `MEMBER_DISCOUNT_RATE`.
- `vendor/acme-money/` — the till team's package, used as is (not changed by this feature).
- `tests/pricing.test.js` — unit tests (isolated) for REQ-001 to REQ-004.

## Change impact

Only `src/pricing.js` changes. Regression tests: `tests/pricing.test.js` (the REQ-001 and REQ-002
cases stay green unchanged).

## Risks

None beyond the requirements.

## Clarifications

None.
