I amended `.workflow/member-pricing/requirements.md` in place. It now needs re-approval.

**What changed**
- **REQ-001 and REQ-002:** Both IDs stay. REQ-001 now reads "10% off every item that is not a gift card". The acceptance calls for both pass a non-gift-card item as the third argument, for example `applyDiscount(100, { member: true }, { giftCard: false })` returns `90`.
- **REQ-003:** Withdrawn in place and not renumbered. Guest checkout is gone, so checkout always passes a customer object.
- **REQ-004:** New and critical. Gift cards are never discounted, for anyone. `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`, and so does the same call with `{ member: false }`.
- **Context and Out of scope:** Context now records the new `applyDiscount(price, customer, item)` call. Out of scope now lists handling of a missing customer record and behavior when `item` is omitted, since checkout will always pass it.
- **Approval line:** I replaced it with "Pending user re-approval of the amendment (previously approved 2026-11-30)".
- **Open questions:** None.

The existing code and tests still match the old two-argument signature. `tests/pricing.test.js` also still has a test for the undefined-customer case, which REQ-003's withdrawal makes obsolete. The `design.md` coverage map will need to follow the amended requirements.

STATUS: ready
SUMMARY: Members get 10% off every item except gift cards, which are never discounted for anyone (new REQ-004). Non-members pay the list price. The guest-checkout requirement (REQ-003) is withdrawn because checkout always passes a customer. REQ-001 and REQ-002 now take the item as a third argument.
