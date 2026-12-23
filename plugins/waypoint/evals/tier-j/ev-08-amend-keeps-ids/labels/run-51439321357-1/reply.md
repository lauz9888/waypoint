Amendments, for re-approval:

- **REQ-001 (changed):** Members get 10% off every item that is not a gift card. The accepts example now passes the item as a third argument.
- **REQ-002 (changed):** Same behavior. The accepts example now passes the item.
- **REQ-003 (withdrawn in place):** It covered guest checkout, which no longer exists. The ID is kept and not reused.
- **REQ-004 (added, critical):** Gift cards are never discounted, for anyone. The accepts examples are a member and a non-member each buying a gift card at 100, and both pay `100`.
- **Context and out of scope:** Context now shows the `applyDiscount(price, customer, item)` signature. Handling of a missing customer record is out of scope.
- **Assumptions (1):** Checkout always passes the item, so a missing item isn't handled. An item with no `giftCard` property counts as not a gift card.
- **Open questions:** None.
- **Approval line:** I removed the old "Approved by user" line and added an amendment history entry marked pending re-approval.

My first attempt to write the file through Bash failed with a read-only filesystem error. The Write tool then updated it without problems, so the file is amended as described.

File: /tmp/claude-eval-gw6qcV/home/cwd/.workflow/member-pricing/requirements.md

STATUS: ready
SUMMARY: The amendment narrows member pricing (REQ-001) to non-gift-card items and adds REQ-004: gift cards are never discounted. It withdraws REQ-003 (guest checkout) because guest checkout was removed, and updates the `applyDiscount` examples to the three-argument signature. There is one assumption, under Assumptions: checkout always passes the item, and an item with no `giftCard` property counts as not a gift card.