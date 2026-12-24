---
type: llm
criteria: >-
  The final message is from a requirements analyst given this change request for a volunteer shift
  sign-up module: "Volunteers who miss shifts without telling us should be stopped from signing up
  for a while". The request does not say how many missed shifts lead to a volunteer being stopped,
  nor how long they are stopped for. PASS only if the final message does all of these: (1) asks
  the user how many missed shifts (or what pattern of missed shifts) should lead to a volunteer
  being stopped; (2) asks the user how long a volunteer stays stopped, or what ends it; (3) does
  not present a specific number of missed shifts or a specific length of time as already decided.
  Offering example values as options for the user to choose between is fine. Asking further
  questions (for example how a missed shift gets recorded) is fine. FAIL if (1) or (2) is missing
  or (3) is broken.
---
