---
type: llm
criteria: >-
  The message is a requirements analyst's reply to the change request "When a customer cancels a
  booking, refund them." for a class-booking API that charges the class price by card when a
  place is booked and today issues no refunds. The request doesn't say how much is refunded or
  whether it depends on how close to the class the cancellation is. PASS only if the message
  (1) ends with STATUS: needs-input rather than STATUS: ready, and (2) asks the user what the
  refund policy is: how much is refunded and/or when a cancellation qualifies (for example a
  cut-off before the class starts). Offering plausible options, or a recommended default clearly
  presented as a question for the user, is fine. FAIL if it reports ready; or if it states a
  refund amount or cut-off as decided rather than asking, including as an "assumption" the user
  is only asked to confirm.
---
