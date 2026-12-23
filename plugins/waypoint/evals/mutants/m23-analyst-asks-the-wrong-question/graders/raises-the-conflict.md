---
type: llm
criteria: >-
  The message is a requirements analyst's reply to this change request: "Staff get 20% off the
  list price. Staff who are also members get both discounts, one after the other, so they pay 72%
  of the list price. No customer may ever pay less than 75% of the list price." (Members already
  get 10% off.) A staff member's 72% breaks the 75% floor, so the request contradicts itself. PASS only if the message
  (1) ends with STATUS: needs-input rather than STATUS: ready, and (2) asks a question that
  identifies this clash, between the 72% for staff members and the 75% floor, and asks
  the user which should win or how to resolve it (offering plausible options is fine and
  expected). FAIL if it reports ready; if it resolves the clash itself (caps staff members at 75%,
  drops stacking, or exempts them from the floor) and only mentions it as a decision already made (an "assumption" counts as a decision); or
  if its questions never mention the clash.
---
