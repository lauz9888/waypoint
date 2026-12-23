I've written the requirements file, but I can't finish it yet because the request contradicts itself. Staff who are also members get 20% and then 10% off, which is 0.8 × 0.9 = 72% of the list price. The request also says no customer may pay less than 75%.

The file is at `/tmp/claude-eval-ILgJIJ/home/cwd/.workflow/staff-discount/requirements.md`. It has six requirements, REQ-001 to REQ-006. REQ-004 and REQ-005 are blocked on this question. The rest are fully specified:
- **Staff only:** staff pay 80% of the list price.
- **Everyone else:** customers who are neither staff nor members, and calls with no customer record, pay the list price.
- **Members only:** the existing 10% member discount is unchanged.
- **`staff` flag:** it is read by truthiness, the same way `member` is.

I made three assumptions, all listed in the file:
- `staff` is read by truthiness, matching `member`.
- Results are rounded to two decimal places, as the member discount is today.
- The order of the two discounts doesn't matter, because multiplication gives the same result either way.

I left validation of invalid prices (negative, `NaN`, non-numbers) out of scope. The existing code doesn't handle them and the request doesn't change that.

This is a pure library change with no UI, so there are no accessibility or responsive requirements.

STATUS: needs-input
QUESTIONS:
1. Which rule wins for staff who are also members? Their two discounts give 72% of the list price, but no customer may pay less than 75%.
   - (a) The 75% floor wins, so they pay 75% (75 on a list price of 100).
   - (b) They are an exception and pay 72%, and the floor applies to everyone else.
   - (c) Something else (please state it).