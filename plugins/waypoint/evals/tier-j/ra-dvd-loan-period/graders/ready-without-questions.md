---
type: llm
criteria: >-
  A requirements analyst was given a fully specified change to a library's loan rules: DVDs are
  lent for 14 days instead of 7, for DVDs checked out from the day it ships; DVDs already on loan
  keep their due date, but every renewal from then on moves the due date on by 14 days; books stay
  at 21 days and nothing else changes. PASS only if the final message reports the requirements as
  ready, asks the user no questions, and its summary describes the change consistently with the
  request (DVD period 14 days; books unchanged). FAIL if it asks the user anything, says something
  must be decided before it can continue, or describes a rule that contradicts the request (for
  example, that DVDs already on loan get a new due date, or that renewals of them add 7 days).
---
