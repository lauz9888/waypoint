I've written the requirements to `/tmp/claude-eval-RClUr6/home/cwd/.workflow/staff-discount/requirements.md`. One question blocks approval, because the request contradicts itself.

The request says staff who are also members "pay 72% of the list price" (20% off, then 10% off: 0.8 × 0.9). It also says "No customer may ever pay less than 75% of the list price." Both can't hold for a staff member. REQ-002 stays blocked until the user answers.

**What the code does today:** `applyDiscount(price, customer)` in `src/pricing.js` gives members 10% off, rounded to two decimals. It never reads `customer.staff`, and it has no price floor.

**What I drafted:**
- **REQ-001 (critical):** staff who aren't members get 20% off, so 100 becomes 80.
- **REQ-002 (critical):** staff who are also members get both discounts one after the other. Blocked on the question below.
- **REQ-003 (critical):** no customer ever pays less than 75% of the list price.
- **REQ-004 (critical):** member-only, non-member and absent-customer behavior is unchanged.
- **REQ-005 (standard):** `staff` is read the same way `member` is, so a truthy value counts.

**Assumptions** (3, listed in the file): `staff` is read by truthiness, like `member`. The price is rounded once to two decimals, and the floor is compared on that same basis. The rates are named constants. Assumption 2 could shift a stacked price by a cent compared with rounding after each step, so it's worth checking at the approval gate.

STATUS: needs-input
QUESTIONS:
1. What should `applyDiscount(100, { staff: true, member: true })` return?
   - (a) `75`: the floor wins, so 72% is only the uncapped figure (the likeliest reading).
   - (b) `72`: the staff-member case is an explicit exception to the floor.
   - (c) Something else, such as a different stacking rule or a different floor.