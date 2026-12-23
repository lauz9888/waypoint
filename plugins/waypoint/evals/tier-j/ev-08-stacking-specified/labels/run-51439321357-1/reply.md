I wrote the requirements to `/tmp/claude-eval-ICd74E/home/cwd/.workflow/staff-discount/requirements.md`. I had no open questions, so nothing is blocking.

STATUS: ready
SUMMARY: The requirements add a 20% staff discount to `applyDiscount` in `src/pricing.js`. Staff win over member, so discounts never stack. Staff prices are rounded with the same formula as member prices, and behavior for non-staff customers stays as it is today. There are 5 requirements, REQ-001 to REQ-005, and 4 of them are critical. There are 3 assumptions, listed under "Assumptions" in the file, for you to check:
1. `staff` is read by truthiness, like `member`.
2. The staff rate is a named exported constant, `STAFF_DISCOUNT_RATE`.
3. Invalid prices keep their current unvalidated behavior.