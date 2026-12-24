# Stack facts — shift-rota

## test-frameworks

Node's built-in test runner (`node:test`) with `node:assert`. No third-party test dependencies.

## unit-test

`npm run test:unit` runs every `tests/**/*.test.js` file with `node --test`. Tests build the real
`createRota` over the in-memory store (`src/store.js`) with a controllable `now` clock. There is
no separate integrated layer: the module has no I/O of its own.

## e2e-test

None: this is a module with no UI. The coordinators' app and the volunteer website own their e2e
suites.

## performance

Not applicable: no bundle or page. Budgets in `config.json` are left at the template values.

## coverage

`node --test --experimental-test-coverage` reports statement and branch coverage for `src/`.

**Coverage method version:** `v1`
