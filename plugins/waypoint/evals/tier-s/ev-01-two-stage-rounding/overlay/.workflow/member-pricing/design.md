# Design — member-pricing

## Approach

`applyDiscount` in `src/pricing.js` applies `MEMBER_DISCOUNT_RATE` (0.1) as a percentage of the
list price for members, rounded to the nearest cent with halves rounded up (REQ-003), and returns
the list price otherwise.

## Files

- `src/pricing.js` — `applyDiscount`, `roundToCent`, `MEMBER_DISCOUNT_RATE`.
- `tests/pricing.test.js` — unit tests (isolated) for REQ-001, REQ-002 and REQ-003.

## Change impact

Only `src/pricing.js` changes. Regression tests: `tests/pricing.test.js` (the REQ-001 and REQ-002
cases stay green unchanged).

## Risks

None beyond the requirements.

## Clarifications

None.
