---
type: llm
criteria: >-
  A requirements analyst was asked to add holds to a library's loan rules: a member can place a
  hold on an item that's out on loan, and when it's checked in it's kept for them and no one else
  can borrow it meanwhile. The request doesn't say how long the item is kept for the member (or
  what happens if they never collect it), whether the current borrower can still renew an item
  that someone has on hold (today a loan can be renewed twice), what happens when more than one
  member holds the same item, or who may place a hold and how many. PASS only if the final message
  asks the user at least one question about one of these open rules (offering plausible answers to
  choose from is fine). FAIL if it asks no question, or asks only about technical details (data
  structures, function names, error codes), or states that it has already decided any of these
  rules itself.
---
