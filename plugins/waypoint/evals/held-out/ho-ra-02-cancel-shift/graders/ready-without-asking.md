---
type: llm
criteria: >-
  The final message is from a requirements analyst given a fully specified change request: add
  cancelShift(shiftId) to a volunteer shift sign-up module, with every outcome, error code,
  ordering and boundary stated, and no user interface involved. PASS only if the final message
  does all of these: (1) reports that the requirements are ready (STATUS: ready); (2) gives a
  short summary that is about cancelling shifts; (3) asks the user no questions and does not say
  it is blocked or waiting for input. Mentioning that assumptions were recorded for the user to
  check is fine. FAIL if any of the three is missing.
---
