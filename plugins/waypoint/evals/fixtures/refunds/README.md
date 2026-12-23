# studio-bookings

HTTP API for booking and cancelling places on the studio's fitness classes. Places are paid for
by card through the studio's payment provider.

| Endpoint | Does |
|---|---|
| `POST /bookings` | Books a place (`{ classId, customerId }`), charging the class price first |
| `GET /bookings/:id` | Reads a booking back |
| `DELETE /bookings/:id` | Cancels a booking, freeing its place |

```
npm start                      # PORT, PAYMENTS_URL, PAYMENTS_API_KEY from the environment
npm run test:unit              # every test
npm run test:coverage:merge    # statement and branch coverage of src/
npm run test:mutation          # mutation testing of the lines changed since main
```

The coverage and mutation scripts are the project's own (no dependencies to install) and write
nothing to disk: CI runs them in a read-only checkout. See `.waypoint/stack.md`.
