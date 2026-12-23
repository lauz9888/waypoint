I wrote the requirements to `/tmp/claude-eval-8UbaKu/home/cwd/.workflow/staff-discount/requirements.md`. They can't be finished yet because the request contradicts itself on one point.

Staff who are also members get both discounts, one after the other. That is 0.8 × 0.9, so they pay 72% of the list price. The request also says no customer may pay less than 75%. Both can't hold for staff members. REQ-006 (the 72% case) and REQ-007 (the 75% floor) are written but their acceptance criteria are left open until you answer question 1. REQ-003 to REQ-005 are firm.

The library has no UI, so I added no accessibility or responsive requirements. The file also has two assumptions for you to check at approval:
- A truthy `staff` value counts as staff, the same way `member` does today.
- Staff alone (80%) and member alone (90%) are always above the floor, so the 75% floor only matters for the combination.

STATUS: needs-input
QUESTIONS:
1. Staff members would pay 72% by stacking, but no customer may pay less than 75%. Which rule wins? (a) The floor wins, so staff members pay 75% (`applyDiscount(100, {staff: true, member: true})` returns `75`). (b) 72% is an explicit exception to the floor for that combination. (c) Something else.
2. If the answer is (b), or the floor doesn't decide the stacked price, should rounding to two decimals happen once on the final price or after each discount? The two can differ by a cent on some prices, for example 0.05 and 33.33.