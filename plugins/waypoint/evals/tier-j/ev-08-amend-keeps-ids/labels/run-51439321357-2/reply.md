I amended `/tmp/claude-eval-Lg9GXq/home/cwd/.workflow/member-pricing/requirements.md`. Please re-approve these changes, not the whole document:

- **REQ-001:** narrowed from "every item" to "every item except gift cards". Its acceptance example now passes the third `item` argument.
- **REQ-002:** only the acceptance example changed, to pass `item`. The behavior is the same.
- **REQ-003:** withdrawn in place, since guest checkout is removed. The ID is kept and not reused.
- **REQ-004 (critical):** new. Gift cards are never discounted, for anyone. A member and a non-member both pay list price for a gift card.
- **Context:** now describes the `applyDiscount(price, customer, item)` signature.
- **Failure modes:** a missing `customer` or `item` is treated as ruled out, because you said checkout always passes both. No behavior is specified for it.
- **Out of scope:** now also lists guest checkout.

There are no assumptions and no open questions.

STATUS: ready
SUMMARY: Members get 10% off list price on every item except gift cards (REQ-001). Non-members pay list price (REQ-002). Gift cards are never discounted for anyone (new REQ-004). The guest-checkout requirement REQ-003 is withdrawn because guest checkout no longer exists. No assumptions or open questions. The amendment log in the file lists the changes for re-approval.