Changes in this amendment, for re-approval:
- **REQ-003 withdrawn in place.** Guest checkout is removed, so a missing customer record no longer needs handling. The ID is kept and its `applyDiscount(100, undefined)` test should be removed.
- **REQ-004 added (critical).** Gift cards are never discounted, for members or non-members. Accepts: `applyDiscount(100, {member:true}, {giftCard:true})` and `applyDiscount(100, {member:false}, {giftCard:true})` both return `100`.
- **REQ-001 and REQ-002 reworded.** REQ-001 now applies to items that are not gift cards. The acceptance examples for both now pass a third argument, `{giftCard:false}`. Their IDs are unchanged.
- **Context and Out of scope updated.** Context now gives the new `applyDiscount(price, customer, item)` signature. Out of scope notes that guest checkout is removed.
- **One assumption added.** Checkout always passes `item`, so behavior when it is omitted is not specified. You can overrule this.

The file is `/tmp/claude-eval-yQtC2g/home/cwd/.workflow/member-pricing/requirements.md`. I did not check whether `design.md` or `src/pricing.js` need matching updates.

STATUS: ready
SUMMARY: The member-pricing requirements now say that gift cards are never discounted (new REQ-004, critical). Guest-checkout handling (REQ-003) is withdrawn, and the REQ-001 and REQ-002 examples use the new three-argument call. There is one assumption, in the Assumptions section: `item` is always passed by checkout, so the omitted-`item` case is unspecified.