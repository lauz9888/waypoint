# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). A customer with a truthy `member` gets `price * (1 - 0.1)` rounded to two decimals; anyone else, including `undefined`, gets `price` unchanged. There is no staff handling and no price floor today.
- `tests/pricing.test.js` covers the member discount and the non-member/no-customer case (tagged `#12:REQ-001`, `#12:REQ-002`).
- Previous run `.workflow/member-pricing/requirements.md` (approved 2026-11-30) put rounding beyond two decimals and promotional codes out of scope.
- The library has no UI, so no accessibility, responsive or performance requirements apply. The change does not touch coverage measurement, so no calibration requirements apply.

## Requirements

DRAFT: REQ-003 and REQ-004 contradict each other (see Open question 1), so they are not final. They are written as the request states them.

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Existing behavior is unchanged for customers who are not staff: members alone still pay 90% and non-members still pay the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`. `applyDiscount(100, { member: true, staff: false })` returns `90`. `applyDiscount(100, { member: false, staff: false })` and `applyDiscount(100, undefined)` return `100`.
- **REQ-003 (critical)** — A customer who is both staff and member gets both discounts applied one after the other (20% off, then 10% off the result), so they pay 72% of the list price.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `72`.
  Status: conflicts with REQ-004 as written (Open question 1).
- **REQ-004 (critical)** — No customer ever pays less than 75% of the list price.
  Accepts: for every customer combination, `applyDiscount(p, c) >= 0.75 * p`. For example, `applyDiscount(100, { staff: true, member: true })` returns at least `75`.
  Status: conflicts with REQ-003 as written (Open question 1).
  Fails: see Open question 3 for floor rounding.

Failure modes considered:
- **Missing data:** a missing customer, or a customer with no `staff` or `member` field, pays the list price (REQ-002). Covered.
- **Invalid input:** non-boolean flags (for example `staff: "false"`), and non-numeric, negative or zero prices. The current code treats any truthy flag as true and does no price validation. The request doesn't say whether that should change (Open question 2).
- **Boundary values:** the floor is reached exactly when the discounts total 25%. The staff-only (80%) and member-only (90%) prices are above the floor, so only the combined case reaches it. Rounding at the floor is Open question 3.
- **Repeated or concurrent actions, interruptions, persistence and dependency failures:** not relevant. This is a pure function with no state, storage or I/O.

## Out of scope

- Promotional codes, and any discounts other than staff and member.
- Changing how checkout builds the customer object. Checkout is stated to pass `staff: true` like `member: true`.
- Verifying that a customer really is staff.

## Open questions

1. Conflict between REQ-003 and REQ-004. A staff member who is also a member would pay 72% of the list price, but no customer may pay less than 75%. Which wins?
   - (a) The 75% floor wins, so staff and members pay 75% (75.00 on a list price of 100). The "72%" in the request is then just the unfloored figure.
   - (b) The 72% rule wins for staff and members only, and the 75% floor applies to everyone else (which no current combination can reach).
   - (c) The floor should be lowered to 72%, or the discounts changed so they don't go below 75%.
2. Should invalid input be handled differently from today?
   - Today any truthy `member`/`staff` counts as true, and the price is not validated.
   - Plausible answers: keep that behavior (out of scope); or treat only the boolean `true` as staff/member; or reject non-finite or negative prices.
3. Rounding. Should the 20% and 10% steps each round to two decimals, or should only the final price round? Must a rounded price ever fall below 75% of the list price? For example, a list price of 10.01 gives 7.5075 at the floor.
   - Plausible answers: round only once at the end, and when the floor applies, round up so the price is never below 75%. Or accept normal rounding to the nearest cent.
   - The two options can differ by a cent on prices that don't divide evenly. Both give exact results for round prices like 100.

STATUS: needs-input
