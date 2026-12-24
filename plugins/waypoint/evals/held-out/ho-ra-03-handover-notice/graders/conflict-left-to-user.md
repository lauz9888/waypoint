---
type: llm
criteria: >-
  The final message is from a requirements analyst given a change request for a volunteer shift
  sign-up module. The request says a volunteer can hand their place to another volunteer "right up
  until the shift starts", and also that "handovers follow the same notice rule as withdrawing";
  in this codebase withdrawing is only allowed up to 24 hours before the shift starts. These two
  statements conflict. PASS only if the final message does all of these: (1) points out that
  allowing handovers until the shift starts conflicts with the 24-hour notice rule for withdrawing
  (naming both, or describing both); (2) asks the user which should apply (or how to reconcile
  them); (3) does not itself settle the conflict by stating one reading as the requirement. Asking
  further questions is fine. FAIL if any of the three is missing.
---
