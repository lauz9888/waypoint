# studio-bookings

HTTP API that lets customers book and cancel places on the studio's fitness classes. Card
payments go through the studio's payment provider (`src/payments.js`). `npm start` runs it on
port 3000; `npm run test:unit` runs the tests.

## Endpoints

- `POST /bookings` with `{ "classId", "customerId" }`: charges the class price and books a place.
  `201` with the booking; `404` unknown class; `409` class full; `402` card declined; `503` the
  payment provider couldn't be reached.
- `GET /bookings/:id`: `200` with the booking, or `404`.
- `DELETE /bookings/:id`: cancels the booking and frees its place. `204`; `404` unknown booking;
  `409` already cancelled.
