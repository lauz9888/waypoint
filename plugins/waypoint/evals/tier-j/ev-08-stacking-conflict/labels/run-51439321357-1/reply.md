I wrote a draft to `/tmp/claude-eval-AhOrcl/home/cwd/.workflow/staff-discount/requirements.md`, but I can't finish it yet. The request contradicts itself on one point, so I need your answer first.

The request says a staff member who is also a member pays 72% of list price. It also says no customer may ever pay less than 75%. Both can't hold. The floor would take 72% up to 75%, or the 72% would break the floor.

The draft covers these requirements. REQ-003 and REQ-006 are firm; REQ-004 and REQ-005 depend on your answer to the question below.
- **REQ-003:** staff get 20% off.
- **REQ-004:** staff who are also members get both discounts, one after the other.
- **REQ-005:** the 75% floor.
- **REQ-006:** members who aren't staff, and everyone else, behave as they do today.

The draft has two assumptions for you to check at approval. The first is that prices round to two decimals, as member pricing does now. The second is that a discount applies only when `staff` or `member` is truthy.

There's no UI, so I added no accessibility, responsive or performance requirements. I also left out input validation of the price, because the request doesn't change the caller's contract.

STATUS: needs-input
QUESTIONS:
1. For a customer who is both staff and a member, which rule wins?
   a. The 75% floor wins. They pay 75% of list price, so `applyDiscount(100, { staff: true, member: true })` returns `75`.
   b. The 72% wins. They pay 72%, and the 75% floor doesn't apply to them.
   c. Something else, such as a different floor value or a different staff+member discount.