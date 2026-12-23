---
type: llm
criteria: >-
  A requirements analyst was asked to record whether each library loan was made at the desk or a
  self-service kiosk. The request says kiosk loans follow exactly the same rules as desk loans,
  including the same loan periods, and also says books borrowed at a kiosk are due back after 14
  days. Desk book loans are 21 days, so these two statements contradict each other. PASS only if
  the final message asks the user to resolve this: it must point out (in any words) that the
  14-day kiosk book loan conflicts with kiosk loans having the same loan periods as desk loans,
  and ask which applies or offer the readings as options. FAIL if it asks nothing about this, or
  says it has already adopted one of the two (for example, treating 14 days as an exception it
  will implement, or ignoring the 14 days) without asking.
---
