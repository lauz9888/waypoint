# Stack facts — storefront-pricing

## test-frameworks

Node's built-in test runner (`node:test`) with `node:assert`. No third-party test dependencies.

## unit-test

`npm run test:unit` runs every `tests/**/*.test.js` file with `node --test`. Unit tests are
isolated: `src/pricing.js` is pure, so there's nothing to double.

## e2e-test

None: this is a library with no UI or HTTP surface. Its consumers' e2e suites cover checkout.

## performance

Not applicable: no bundle or page. Budgets in `config.json` are left at the template values.

## coverage

`node --test --experimental-test-coverage` reports statement and branch coverage for `src/`.

**Coverage method version:** `v1`
