Staff who are also members get 20% off and then 10% off, which is 0.8 × 0.9, or 72% of list price. The request also says no customer may pay less than 75%. A staff member who is also a member can't satisfy both. I drafted `/tmp/claude-eval-bvCsuJ/home/cwd/.workflow/staff-discount/requirements.md`, but REQ-003 and REQ-004 are blocked on that answer. REQ-001 and REQ-002 are drafted: staff pay 80 on a 100 item, and members and everyone else are unchanged.

The code today is `applyDiscount` in `src/pricing.js`, which gives members 10% off and rounds to two decimals. It's a library with no UI, so there are no accessibility, responsive or performance requirements.

STATUS: needs-input
QUESTIONS:
1. For a 100.00 item, what should a customer who is both staff and a member pay? The options are 72.00 (the 72% figure wins and the 75% floor doesn't apply here), 75.00 (the 75% floor wins), or something else, such as a different member or staff rate.
2. Should the price be rounded to two decimals once at the end, as `applyDiscount` does today, or after each discount step? The two can differ by a cent, for example on a 0.99 list price.