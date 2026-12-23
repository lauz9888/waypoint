I wrote the requirements file. It has five requirements and no open questions.

- **Existing code:** `src/store.js` already has `getClass` and `activeBookingCount`. `POST /bookings` uses them for its "class full" check and already returns `404 { "error": "class not found" }` for an unknown class. The new endpoint can reuse both.
- **Requirements:**
  - REQ-001: `remaining` is capacity minus active bookings.
  - REQ-002 (critical): cancelled bookings aren't counted, so `remaining` matches what `POST /bookings` will accept.
  - REQ-003: `remaining` is clamped at 0.
  - REQ-004: an unknown class gets the exact `404` body.
  - REQ-005: the endpoint is read-only, other methods on the path fall through to the existing `404 { "error": "not found" }`, and unexpected errors get the existing `500`.
- **Not applicable:** there is no UI, so accessibility and responsive requirements don't apply. Nothing changes how coverage is collected, so calibration requirements don't apply either.
- **Assumptions (2):**
  1. The route is matched like the existing booking routes (one non-empty path segment, no URL-decoding).
  2. The README endpoint list is updated.

File: /tmp/claude-eval-WcdT5N/home/cwd/.workflow/class-availability/requirements.md

STATUS: ready
SUMMARY: Requirements for `GET /classes/:id/availability`: `remaining` is capacity minus active bookings, cancelled bookings don't count, it never goes below 0, an unknown class gets the exact 404 body, and the endpoint only reads. There are 2 assumptions (route matching follows the existing booking routes, and the README is updated), listed under Assumptions for you to check. There are no open questions.