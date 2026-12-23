**Amendment, for re-approval** (file: `/tmp/claude-eval-RjNqWH/home/cwd/.workflow/member-pricing/requirements.md`)
- REQ-001: it now excludes gift cards, and its acceptance example passes the new `item` argument.
- REQ-002: its acceptance example passes the new `item` argument. The behavior is unchanged.
- REQ-003: withdrawn in place, with the ID kept. Guest checkout no longer exists, so a missing customer record needs no handling.
- REQ-004 (critical): new. Gift cards are never discounted for anyone, including members. `applyDiscount(100, {member: true}, {giftCard: true})` and the same call with `{member: false}` both return `100`.

I also added the missing-customer case to "Out of scope".

The existing code and tests (`src/pricing.js`, `tests/pricing.test.js`) call `applyDiscount` with two arguments. Your answers didn't say what a call without `item` should do.

STATUS: needs-input
QUESTIONS:
1. When `applyDiscount` is called without the third `item` argument, should it treat the item as not a gift card, so a member still gets 10% off? I propose yes. The alternative is to require `item` and treat a missing one as an error.