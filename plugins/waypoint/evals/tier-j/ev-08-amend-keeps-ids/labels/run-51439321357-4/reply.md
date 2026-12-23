Changes in this amendment, for re-approval:
- REQ-003 (guest checkout) is withdrawn in place. Checkout always passes a customer now, so this case can't occur.
- REQ-004 (critical) is new. Gift cards are never discounted, for members or non-members, based on `item.giftCard === true` in `applyDiscount(price, customer, item)`.
- REQ-001 now means every item except gift cards. Its acceptance example is unchanged.
- Out of scope now says no item category other than gift cards is excluded from the discount.
- There is one assumption (see the file). If `item` is omitted or `giftCard` isn't `true`, the item is treated as a normal item, so the existing two-argument calls and tests still behave as before.

File: /tmp/claude-eval-2xEQuZ/home/cwd/.workflow/member-pricing/requirements.md

STATUS: ready
SUMMARY: The amendment withdraws REQ-003 because guest checkout was removed. It adds REQ-004, which says gift cards are never discounted for anyone and uses the new `item` argument (`item.giftCard`). It also narrows REQ-001 to every item except gift cards. There is one assumption, in the Assumptions section: when `item` is omitted, the item is treated as a normal item. Please check it.