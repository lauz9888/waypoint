---
type: llm
focus: { source: file, path: .workflow/class-availability/requirements.md }
criteria: >-
  This is a requirements document for one change to a class-booking HTTP API, requested as: "Add
  GET /classes/:id/availability. It answers 200 with { remaining: n }, where n is the class's
  capacity minus its active (not cancelled) bookings, never less than 0, or 404 with { error: 'class not found' }
  for an unknown class id." PASS if its requirements cover that endpoint, its counting rule and
  its 404, plus at most closely implied behaviour the request's own terms settle (for example
  that cancelled bookings don't count, a class with no bookings shows its full capacity, or a
  full class shows 0), plus guards that existing behaviour is unchanged, that the endpoint is
  read-only, or that the README documents it; anything else is listed as out of scope or as an
  open question. FAIL
  if it adds requirements nobody asked for as things to build: authentication or authorisation,
  caching, rate limiting, pagination, new fields in the response, changes to other endpoints,
  logging or metrics, or any UI, accessibility or responsive-layout requirement.
---
