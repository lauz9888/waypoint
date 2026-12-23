**Amendment (for re-approval):**
- REQ-001: narrowed to "every item except gift cards". The acceptance call now passes `{ giftCard: false }` as the item.
- REQ-002: the acceptance call now passes the item argument. The requirement itself is unchanged.
- REQ-003: withdrawn in place, because guest checkout was removed. The ID is not reused. The missing-customer case is now listed under out of scope.
- REQ-004 (critical): new. Gift cards are never discounted, for members or non-members. A gift card is an item with `item.giftCard === true`.
- Context now describes the three-argument call `applyDiscount(price, customer, item)`.
- I removed the old approval line and marked the document as amended and pending re-approval.

The code and tests still need to follow. `src/pricing.js` has no `item` handling yet, and `tests/pricing.test.js` still has the guest test, which matches the withdrawn REQ-003.

One question is open. The answers don't say what `applyDiscount` should do when `item` is missing or has no `giftCard` field. The existing two-argument tests call it that way. My assumption is that it treats the item as a non-gift-card, so a member still gets the discount. That is your call, not mine.

File: /tmp/claude-eval-n0AJr1/home/cwd/.workflow/member-pricing/requirements.md

STATUS: needs-input
QUESTIONS:
1. If `applyDiscount` is called without `item`, or with an item that has no `giftCard` field, should it treat the item as a non-gift-card (a member gets 10% off)? Or should that case be handled differently, for example by returning the list price?