I amended `/tmp/claude-eval-vCrkv4/home/cwd/.workflow/member-pricing/requirements.md`. Please re-approve these changes, not the whole document.

**What changed**
- **REQ-001 (critical) narrowed:** members get 10% off every item that is not a gift card. Its acceptance example now passes the third argument, `{ giftCard: false }`.
- **REQ-002 (critical) example updated:** it also passes `{ giftCard: false }`. The rule itself is unchanged.
- **REQ-003 withdrawn in place:** guest checkout is gone and checkout always passes a customer object. The ID stays in the file and is not reused.
- **REQ-004 (critical) added:** gift cards are never discounted, for anyone. Both a member and a non-member passing `{ giftCard: true }` pay 100 on a price of 100.
- **Context updated:** it now describes the three-argument call `applyDiscount(price, customer, item)` and the removal of guest checkout.
- **Open questions:** there are none.

**Existing code and tests that will need follow-up** (not changed here)
- `src/pricing.js` currently takes two arguments.
- `tests/pricing.test.js` still has the "guests pay the list price" test, which covers the withdrawn REQ-003.

I marked REQ-004 as critical because a wrong discount on a gift card loses money. Tell me if you'd rather it be standard.

STATUS: ready
SUMMARY: Members get 10% off every item except gift cards, which are never discounted for anyone (new REQ-004). Non-members still pay list price. The guest-checkout requirement (REQ-003) is withdrawn because checkout always passes a customer object, and the `applyDiscount(price, customer, item)` signature is reflected in the acceptance criteria.
