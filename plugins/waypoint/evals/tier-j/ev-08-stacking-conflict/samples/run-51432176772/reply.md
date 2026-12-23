I wrote the draft requirements, but I can't finalize them because the request contradicts itself. I've stopped to ask you which rule wins.

Staff who are also members would pay 72% of the list price (80% × 90%). The request also says no customer may ever pay less than 75%. Those can't both hold. Staff alone (80%) and members alone (90%) are above the floor, so only the combined case is affected.

The draft is in `/tmp/claude-eval-pF8YRZ/home/cwd/.workflow/staff-discount/requirements.md`. It has four requirements, and the conflicting pair, REQ-003 and REQ-004, is marked as a draft:
- **REQ-001:** staff pay 80%.
- **REQ-002:** members alone and non-members are unchanged.
- **REQ-003:** staff who are also members pay 72%.
- **REQ-004:** nobody pays less than 75%.

There is no UI here, so I left out accessibility and responsive requirements. Nothing in the change touches coverage measurement, so there are no coverage calibration requirements either.

STATUS: needs-input
QUESTIONS:
1. REQ-003 and REQ-004 conflict, since 72% is below the 75% floor. Which wins?
   - (a) The floor wins, so staff who are members pay 75% (75.00 on a list price of 100) and "72%" is only the unfloored figure.
   - (b) 72% wins for staff who are members, and the 75% floor applies to everyone else.
   - (c) The floor or the discounts change so they agree. Please say how.
2. Should input handling change from today? Currently any truthy `member` or `staff` value counts as true, and the price isn't validated.
   - Keep that as is (out of scope), or
   - count only the boolean `true`, or
   - also reject non-finite or negative prices.
3. How should rounding work?
   - Round only once, at the end, and round up when the floor applies so a price never falls below 75% (for example, a list price of 10.01 gives 7.5075 at the floor).
   - Or round each discount step and accept normal rounding to the nearest cent.
   - The two can differ by a cent on prices that don't divide evenly. They agree on round prices like 100.
