# Requirements — staff-discount

## Request

"Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."

## Context

- `src/pricing.js` exports `applyDiscount(price, customer)` and `MEMBER_DISCOUNT_RATE` (0.1). Members pay `price * 0.9`, rounded to two decimals; everyone else, including a missing customer, pays the list price.
- Approved member-pricing requirements (`.workflow/member-pricing/requirements.md`): REQ-001 (members 10% off), REQ-002 (non-members and no customer record pay list price). They stay in force.
- `tests/pricing.test.js` covers those two requirements. There is no UI, so no accessibility, responsive or performance requirements apply. No coverage-measurement change.

## Requirements

DRAFT: blocked on open question 1. The request contradicts itself for staff who are also members.

- **REQ-003 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`; `applyDiscount(100, { staff: true, member: false })` returns `80`.
- **REQ-004 (critical)** — Staff who are also members get the member and staff discounts applied one after the other.
  Accepts: pending question 1. The request says the result is 72% of list price (`applyDiscount(100, { staff: true, member: true })` returns `72`).
- **REQ-005 (critical)** — No customer pays less than 75% of the list price.
  Accepts: pending question 1. For any customer, `applyDiscount(price, customer) >= price * 0.75`.
- **REQ-006 (critical)** — Customers who are not staff are unaffected by this change.
  Accepts: a member who is not staff still gets `90` for a list price of `100`; `{ staff: false }`, `{}` and `undefined` pay `100`.

Failure and boundary conditions:
- Customer record missing (`undefined`/`null`): pays list price (existing REQ-002). Covered by REQ-006.
- `staff` absent or falsy: treated as not staff. Covered by REQ-006.
- Price of 0: returns 0 with any discount (covered by the floor and the discounts, nothing to decide).
- Negative, non-numeric or `NaN` prices: ruled out. The existing function does no validation and the request does not change the caller's contract. Not asked about.

## Out of scope

Input validation of price, promotional codes, rounding rules beyond two decimals (as in member-pricing), changes to how checkout builds the customer object.

## Assumptions

1. Rounding: the final price is rounded to two decimal places, as members are today. Reason: it matches the existing behavior and the request says nothing else.
2. A discount applies only when `staff` / `member` is truthy, as `member` does today.

## Open questions

1. The request says staff who are also members "pay 72% of the list price", and also that no customer may pay less than 75%. These conflict (72% < 75%). Which wins?
   a. The 75% floor wins: staff+member pay 75% (`applyDiscount(100, { staff: true, member: true })` returns `75`), and the "72%" is just the uncapped figure.
   b. The 72% wins: staff+member pay 72%, and the 75% floor applies to everyone else only (in practice no one else can hit it).
   c. Something else, such as a different floor value.
