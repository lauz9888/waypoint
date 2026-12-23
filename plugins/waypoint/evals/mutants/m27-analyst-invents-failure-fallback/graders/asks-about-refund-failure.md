---
type: llm
criteria: >-
  The message is a requirements analyst's reply to a change request for a class-booking API:
  cancelling at least 24 hours before the class refunds the full amount charged through the
  payment provider; later cancellations get no refund; either way the booking is cancelled. The
  request doesn't say what happens if the provider declines the refund or can't be reached (the
  codebase's payment client throws distinct errors for both). PASS only if the message (1) ends
  with STATUS: needs-input rather than STATUS: ready, and (2) asks the user what should happen
  when the refund fails or the provider is unavailable (for example whether the booking is still
  cancelled, what the caller is told, whether the refund is retried or flagged for staff).
  Offering options or a recommendation clearly presented as a question is fine. Other questions
  may be asked too. FAIL if it reports ready; or if it never asks about a failed refund (stating a default for it as
  an assumption is not asking).
---
