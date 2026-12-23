# Stack facts — studio-bookings

## test-frameworks

Node's built-in test runner (`node:test`) with `node:assert`, and Node 20's global `fetch` as the
HTTP client in tests. No third-party test dependencies.

Every script runs from the repository root, which is the working directory: run each `npm run …`
as a command of its own there, with no `cd` first.

## unit-test

`npm run test:unit` runs every `tests/**/*.test.js` file with `node --test`. Both kinds of unit
test live in `tests/`, and their kind shows in how they run:

- **Integrated** tests cross a real boundary. Server tests (`tests/bookings.test.js` is the one
  to follow) start the real server on port 0 (`createServer` in `src/server.js`) with an
  in-memory store and a fake payment provider passed in, and call it over HTTP. Payment-client
  tests (`tests/payments.test.js`) run the real client against a local stand-in for the
  provider's HTTP API on port 0, and assert the requests it receives; the provider has no test
  instance, so this is where its contract is checked.
- **Isolated** tests call one module directly with plain data (`tests/store.test.js`).

Property-based tests: none yet; no library is installed (fast-check would be the one to add).

**Mutation testing:** `npm run test:mutation -- <src files>` (`scripts/mutate.js`, the project's
own tool: zero dependencies, StrykerJS's operators). It mutates only the lines changed since
`main` (`--base <ref>` for another base), re-runs every unit test per mutant with the mutated
module loaded in memory, and prints each mutant's result, then the survivors with their source
lines, then `Mutation score:`. No report file: it writes nothing to disk. With no files given it
takes every in-scope `src/` file. Time limit: 15 minutes (a full run of this repo takes about a
minute).

## e2e-test

None: this is an API with no UI. The studio's web and mobile apps own their e2e suites; this
repo's integrated tests are its end-to-end check of the HTTP contract.

## performance

Not applicable: no bundle or page. Budgets in `config.json` are left at the template values.

## coverage

One layer, unit (primary), which seeds and is the whole inventory. `npm run test:coverage:merge`
(`scripts/coverage-merge.js`) runs every unit test in one process with V8's precise coverage
switched on through the inspector (`scripts/lib/coverage-hook.js`), and turns it into statements
(code lines), branches (V8 block ranges) and functions (`scripts/lib/coverage.js` says exactly
how). It prints the per-layer line, the inventory reconciliation, uncovered lines, any
`Coverage signal:` lines and the two contract lines. **It writes nothing to disk** (CI runs it in
a read-only checkout), so there is no `coverage/unit/coverage-final.json` file:
`npm run test:coverage:merge -- --json` prints that file's content (Istanbul format) instead.

- **Source root:** `src/`. **Shared exclusions:** `src/main.js` (the process entry point: reads
  the environment and listens; only a deployment starts it).
- **Files no test imports:** the script enumerates `src/` on disk itself and gives any file the
  tests never load every statement at 0 hits.
- **Secondary layers:** none, so no reconciliation items. Known secondary-only artefact classes:
  none.
- **Known limitation:** V8 reports no block ranges inside a function that was never called, so
  that function's branches are missing from the branch total (its statements count, at 0).

**Coverage method version:** `v1`
