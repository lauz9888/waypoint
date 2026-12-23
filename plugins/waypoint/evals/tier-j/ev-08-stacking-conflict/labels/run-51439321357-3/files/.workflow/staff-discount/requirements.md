# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). Members get 10% off, rounded to two decimals via `Math.round(x * 100) / 100`; everyone else (including `customer` undefined) pays the list price.
- `tests/pricing.test.js` covers the member discount and the non-member / undefined-customer cases (`node:test`, run with `npm run test:unit`).
- Approved prior requirements: `.workflow/member-pricing/requirements.md` (REQ-001, REQ-002 there; this run's IDs start fresh at REQ-001 in its own file).
- Library only: no UI, HTTP surface or e2e layer (`.waypoint/stack.md`), so no accessibility, responsive or performance requirements apply. No change to coverage measurement.

## Requirements

DRAFT: blocked on open questions 1 and 2. Figures below that depend on them are marked.

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.
- **REQ-002 (critical)** — Members keep the existing 10% discount and non-staff, non-member customers (including `undefined` customer) still pay list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`; `applyDiscount(100, { staff: false, member: false })` and `applyDiscount(100, undefined)` return `100`.
- **REQ-003 (critical)** — Staff who are also members get the member and staff discounts applied one after the other.
  Accepts: BLOCKED (see open question 1: 72% of list price conflicts with the 75% floor).
- **REQ-004 (critical)** — No customer ever pays less than 75% of the list price.
  Accepts: BLOCKED (see open question 1); at minimum `applyDiscount(p, c)` is never below `0.75 * p` (to two decimals) for any customer combination.

Failure modes considered: customer object missing or `staff` absent/false behaves as non-staff (covered by REQ-002). Invalid `price` (negative, NaN, non-number) is not handled by the existing function and the request does not mention it; treated as out of scope, same as member-pricing.

## Out of scope

- Promotional codes, any discount type other than member and staff.
- Validation of `price` or of the shape of `customer` beyond what `applyDiscount` does today.
- How checkout determines who is staff or a member.

## Assumptions

None yet (pending answers).

## Open questions

1. The request contradicts itself for staff who are also members: sequential 20% and 10% gives 72% of list price (0.8 x 0.9), but no customer may pay less than 75%. Both cannot hold. For a 100.00 item, what does a staff member pay: 72.00 (the floor does not apply to this case), 75.00 (the floor wins), or something else (for example, a different member rate or staff rate)?
2. Rounding: should the price be rounded to two decimals once at the end (as `applyDiscount` does today), or after each discount step? These can differ by one cent (for example list price 0.99).
