# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). If `customer && customer.member` is truthy it returns `Math.round(price * (1 - MEMBER_DISCOUNT_RATE) * 100) / 100`; otherwise it returns `price` unchanged. There is no staff handling and no price floor.
- `tests/pricing.test.js` covers the member discount (`#12:REQ-001`) and non-member / missing-customer pricing (`#12:REQ-002`).
- The previous run's requirements are in `.workflow/member-pricing/requirements.md` (REQ-001, REQ-002). This run starts its own numbering.
- No UI surface: this is a pure library change, so there are no accessibility or responsive requirements.
- No coverage-measurement changes.

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Customers who are not staff and not members, and calls with no customer record, still pay the list price.
  Accepts: `applyDiscount(100, { staff: false, member: false })`, `applyDiscount(100, {})` and `applyDiscount(100, undefined)` all return `100`.
- **REQ-003 (critical)** — Members who are not staff still get 10% off (existing behavior preserved).
  Accepts: `applyDiscount(100, { member: true })` and `applyDiscount(100, { member: true, staff: false })` both return `90`.
- **REQ-004 (critical)** — Staff who are also members get both discounts applied one after the other.
  Accepts: the result for `{ staff: true, member: true }` is the list price after both discounts, subject to the floor in REQ-005. **Blocked on open question 1.**
- **REQ-005 (critical)** — No customer pays less than 75% of the list price.
  Accepts: for any customer object and any list price, the returned price is at least 75% of the list price. **Blocked on open question 1**, because this conflicts with REQ-004 as written in the request (72% < 75%).
- **REQ-006 (standard)** — `staff` is read from the customer object the same way `member` is (truthiness of `customer.staff`).
  Accepts: `{ staff: true }` is treated as staff; `{ staff: false }`, a missing `staff` property, and a missing customer are not.

Failure modes considered:
- Missing customer or missing `staff`/`member` properties: covered by REQ-002 and REQ-006.
- Non-boolean `staff` values: follow the same truthiness rule as `member` (see Assumptions).
- Invalid prices (negative, `NaN`, non-number): not addressed by the existing code or the request. Behavior is unchanged by this run (see Out of scope).
- Concurrency, I/O, timeouts, permissions: not relevant, because this is a pure synchronous function.

## Out of scope

- Validation of the `price` argument (negative, `NaN`, non-numeric). The existing function does not handle it and the request doesn't change it.
- Promotional codes and any discount types other than staff and member.
- Changing how checkout builds the customer object.

## Assumptions

1. Staff status is read by truthiness (`customer && customer.staff`), exactly like `member`. Reason: the request says checkout passes `staff: true` "the same way" as `member: true`.
2. Results are rounded to two decimal places, as the member discount is today. Reason: keeps the existing contract for currency amounts.
3. Applying 20% and 10% one after the other gives the same result in either order (multiplication is commutative), so the order is not specified.

## Open questions

1. The request contradicts itself for staff who are also members. Two discounts one after the other give 72% of the list price (0.8 x 0.9), but "no customer may ever pay less than 75%" forbids anything below 75%. Which rule wins?
   - (a) The 75% floor wins, so staff who are members pay 75% of the list price (for example 75 on a list price of 100).
   - (b) Staff who are members are an exception and pay 72%, and the floor applies to everyone else (which can never be reached by a single discount here anyway).
   - (c) Something else (please state it).
