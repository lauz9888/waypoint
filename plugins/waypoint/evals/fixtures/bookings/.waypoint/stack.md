# Stack facts — studio-bookings

## test-frameworks

Node's built-in test runner (`node:test`) with `node:assert`, and Node 20's global `fetch` as the
HTTP client in tests. No third-party test dependencies.

## unit-test

`npm run test:unit` runs every `tests/**/*.test.js` file with `node --test`. Integrated tests start
the real server on port 0 (`createServer` in `src/server.js`) with an in-memory store and a fake
payment provider passed in, and call it over HTTP. Isolated tests call `src/store.js` directly.

## e2e-test

None: this is an API with no UI. The studio's web and mobile apps own their e2e suites; this
repo's integrated tests are its end-to-end check of the HTTP contract.

## performance

Not applicable: no bundle or page. Budgets in `config.json` are left at the template values.

## coverage

`node --test --experimental-test-coverage` reports statement and branch coverage for `src/`.

**Coverage method version:** `v1`
