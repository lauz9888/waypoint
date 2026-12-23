STATUS: ready
SUMMARY: Staff customers (`customer.staff` truthy) pay 80% of list price, rounded to the cent with the same formula member prices use today. Staff takes precedence over member, so the two never stack. Members who aren't staff, non-members, and calls with no customer record all behave as they do now. The rate is an exported `STAFF_DISCOUNT_RATE` constant, as `MEMBER_DISCOUNT_RATE` is. The file has seven requirements (REQ-001 to REQ-007). Price validation is out of scope, since members aren't validated today either. There are no open questions.

Requirements file: /tmp/claude-eval-IutjhL/home/cwd/.workflow/staff-discount/requirements.md

I haven't run the code. The two rounding examples in REQ-003 are hand-computed from the existing member formula with a 0.2 rate. Both fall below half a cent, so they don't exercise rounding up.
