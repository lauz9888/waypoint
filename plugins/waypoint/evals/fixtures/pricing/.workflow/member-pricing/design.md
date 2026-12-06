# Design — member-pricing

## Approach

`applyDiscount` in `src/pricing.js` applies `MEMBER_DISCOUNT_RATE` (0.1) as a percentage of the
list price for members, rounded to two decimal places, and returns the list price otherwise.

## Files

- `src/pricing.js` — `applyDiscount`, `MEMBER_DISCOUNT_RATE`.
- `tests/pricing.test.js` — unit tests (isolated) for REQ-001 and REQ-002.

## Change impact

Only `src/pricing.js` changes. Regression tests: `tests/pricing.test.js` (both cases stay green
unchanged).

## Risks

None beyond the requirements.

## Clarifications

None.
