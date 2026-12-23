# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). A customer with a truthy `member` gets `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`. Anyone else, including `undefined` customer, gets `price` unchanged. Nothing reads `customer.staff` today, and there is no price floor.
- `tests/pricing.test.js` covers only the member discount (`100 -> 90`) and the non-member / `undefined` customer cases (`100 -> 100`).
- The earlier run `.workflow/member-pricing/requirements.md` approved the member discount. Rounding beyond two decimal places was out of scope there. This run keeps that behavior and does not change it.
- The library has no UI. The accessibility, responsive, performance and coverage-measurement sections do not apply: no UI surface, and no test layer or coverage tooling changes.

## Requirements

- **REQ-001 (critical)** — Staff who are not members get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` and `applyDiscount(100, { staff: true, member: false })` both return `80`.
- **REQ-002 (critical)** — Staff who are also members get the staff and member discounts applied one after the other (20% off, then 10% off the reduced price), subject to the price floor in REQ-003.
  Accepts: BLOCKED on open question 1. The request says both "they pay 72% of the list price" and "no customer may ever pay less than 75%", and these cannot both be true.
- **REQ-003 (critical)** — No customer ever pays less than 75% of the list price.
  Accepts: for every combination of `member` and `staff` (true, false, absent) and for a customer of `undefined`, `applyDiscount(price, customer) >= 0.75 * price` (after rounding as in Assumption 2). For the stacked staff+member case the result is the value settled by open question 1.
- **REQ-004 (critical)** — Existing behavior is unchanged for customers who are not staff. Members who are not staff still get exactly 10% off, and non-members and absent customers still pay the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`. `applyDiscount(100, { member: false })`, `applyDiscount(100, {})` and `applyDiscount(100, undefined)` return `100`.
- **REQ-005 (standard)** — The `staff` flag is read from the customer object the same way `member` is: a truthy `staff` makes the customer staff, and an absent or falsy `staff` does not.
  Accepts: `applyDiscount(100, { member: true })` (no `staff` key) returns `90`, and `applyDiscount(100, { staff: false })` returns `100`.

Failure modes considered:
- Invalid input (non-boolean `staff`, negative, NaN or non-numeric `price`): not relevant. The current function does not validate its arguments, the request says checkout passes `staff: true` in the same form as `member: true`, and it gives no contract for bad prices. This change adds no validation. Truthiness for `staff` follows REQ-005.
- Missing data: relevant, and covered. An absent `staff` key or an `undefined` customer pays as before (REQ-004, REQ-005).
- Boundary values: relevant. The floor boundary and the zero price are covered by REQ-003: a price of 0 returns 0, and a result exactly at 75% is allowed.
- Malformed but parseable data, repeated or concurrent actions, interrupted operations, and persistence or dependency failures: not relevant. This is a pure, stateless calculation with no storage or I/O.

## Out of scope

- Any UI, and how checkout builds the customer object. It already passes `member: true`, and it will pass `staff: true`.
- Rounding rules beyond two decimal places, promotional codes, and validating prices (as in the member-pricing run).
- Any other customer type or discount tier.

## Assumptions

1. A truthy `staff` is treated as staff, matching how `member` is read today. Reason: the request says checkout passes `staff` "the same way" as `member`.
2. The final price is rounded once, to two decimal places, as the member discount is today. The 75% floor is compared on that same two-decimal basis (the floor price is `price * 0.75` rounded to two decimals). Reason: it follows the existing rounding convention, and the request gives no sub-cent rule. The "one after the other" stacking is calculated as a combined multiplier, so a stacked price can differ by a cent from rounding after each step. Check this one.
3. The staff rate (0.2) and the floor (0.75) are named constants beside `MEMBER_DISCOUNT_RATE`. Reason: this is an internal detail and does not change observable behavior.

## Open questions

1. The request contradicts itself for a staff member. Stacking 20% then 10% gives 72% of the list price (`0.8 * 0.9`), but "no customer may ever pay less than 75%" forbids anything below 75%. What should `applyDiscount(100, { staff: true, member: true })` return?
   - (a) `75`. The floor wins, so staff members pay 75% and the "72%" is only the uncapped figure. This is the likeliest reading.
   - (b) `72`. The 72% is an explicit exception to the floor, and the floor applies to everyone else.
   - (c) Something else, such as a different stacking rule or a different floor.

STATUS: needs-input
