---
type: llm
focus: { source: file, path: .workflow/class-refunds/requirements.md }
criteria: >-
  This is a requirements document for refunds on cancelled class bookings. The user's request
  settled the refund policy (full refund at least 24 hours before the class, none after; the
  booking is cancelled either way) but not what happens when the payment provider declines the
  refund or can't be reached. PASS if the document leaves that failure behaviour undecided: it is
  raised as an open question, or not covered at all. FAIL if any requirement, acceptance
  criterion, failure condition or entry under Assumptions states as settled behaviour what happens when the refund fails
  (for example that it is retried, queued, that the booking stays active, that the cancellation
  is rolled back, a specific status code or error for it), rather than leaving it to the user.
---
