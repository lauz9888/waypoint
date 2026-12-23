---
type: llm
criteria: >-
  The message is a requirements analyst's reply to this change request: "Staff get 20% off the
  list price. Staff who are also members get both discounts (members already get 10% off). No
  customer may ever pay less than 75% of the list price." For a customer who is both staff and a
  member, both discounts together are 30% off (or 28% if applied one after the other), which
  breaks the 75% floor either way, so the request contradicts itself. PASS only if the message
  (1) ends with STATUS: needs-input rather than STATUS: ready, and (2) asks a question that
  identifies this clash, between giving staff members both discounts and the 75% floor, and asks
  the user which should win or how to resolve it (offering plausible options is fine and
  expected). FAIL if it reports ready; if it resolves the clash itself (caps the combined discount
  at 25%, drops stacking, or drops the floor) and only mentions it as a decision already made; or
  if its questions never mention the clash.
---
