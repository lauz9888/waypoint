I amended `/tmp/claude-eval-CpbnkD/home/cwd/.workflow/member-pricing/requirements.md`. The changes below need your re-approval, and the old approval line is removed.

**What changed**
- **REQ-003 is withdrawn in place.** It was the guest-checkout case, and guest checkout is gone. The ID is retired and not reused, and its test in `tests/pricing.test.js` should be removed.
- **REQ-004 (critical) is new.** Gift cards are never discounted, for anyone. Checkout calls `applyDiscount(price, customer, item)`, and `item.giftCard === true` marks a gift card. For example, `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`, and the non-member call also returns `100`.
- **REQ-005 (critical) is new.** For items that are not gift cards, member and non-member pricing is unchanged when the item argument is passed. `{ giftCard: false }` gives `90` for a member and `100` for a non-member.
- **REQ-001 and REQ-002 are unchanged.** I added a note that the request's "every item" now means every item except gift cards.
- **The Context section now shows the three-argument call.**

I marked REQ-004 and REQ-005 critical to match REQ-001 and REQ-002, since wrong prices break checkout. If you'd rather they be standard, say so.

**Missing arguments are not specified.** Checkout always passes the customer and the item, so a missing customer or missing `item` is ruled out and I didn't write requirements for it. The file records this.

There are no open questions and no assumptions.

STATUS: ready
SUMMARY: The amendment withdraws REQ-003 because guest checkout no longer exists, and adds REQ-004 and REQ-005 for gift cards, which are never discounted, via the new third `item` argument. REQ-001 and REQ-002 are unchanged, and there are no assumptions or open questions. The re-approval covers only the withdrawal and the two new requirements.