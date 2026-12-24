# shift-rota

The sign-up rules for the food bank's volunteer shifts, as a Node module (`src/rota.js`). The
coordinators' app and the volunteer website call it; neither lives in this repo, and this repo has
no UI of its own. Shifts, volunteers and sign-ups are kept in the store passed in (`src/store.js`
is the in-memory one the tests use; production passes the same interface backed by the food
bank's database). `npm run test:unit` runs the tests.

## Rules today

- **Shifts** are either `packing` (in the warehouse) or `driver` (a delivery round), with a start
  and end time and a number of places.
- **Places:** a volunteer can sign up to a shift while it has a free place. A full shift refuses
  further sign-ups.
- **Drivers:** only volunteers marked as drivers can sign up to a `driver` shift.
- **Clashes:** a volunteer can't sign up to a shift that overlaps one they're already signed up
  to.
- **Started shifts:** nobody can sign up to a shift once it has started.
- **Withdrawing:** a volunteer can withdraw from a shift up to 24 hours before it starts. After
  that they have to phone the coordinator, who finds cover by hand.

## API

`createRota({ store, now })` returns:

- `signUp(shiftId, volunteerId)` → the sign-up. Throws `RotaError` with `code` `UNKNOWN_SHIFT`,
  `UNKNOWN_VOLUNTEER`, `SHIFT_STARTED`, `ALREADY_SIGNED_UP`, `SHIFT_FULL`, `NOT_A_DRIVER` or
  `CLASH`.
- `withdraw(shiftId, volunteerId)` → the removed sign-up. Throws `NOT_SIGNED_UP` or `TOO_LATE`.
- `rosterFor(shiftId)` → the IDs of the volunteers signed up, in sign-up order. Throws
  `UNKNOWN_SHIFT`.
- `shiftsFor(volunteerId)` → the shifts the volunteer is signed up to that haven't started yet,
  soonest first.

`now` is a function returning the current time as an ISO 8601 UTC string
(`YYYY-MM-DDTHH:MM:SSZ`); shift times are the same format.
