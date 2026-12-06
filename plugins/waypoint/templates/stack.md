# Stack facts

<!-- Generator: this file is the project's stack-specific prose, read by the pipeline's agents
     at run time (see the Waypoint plugin's STANDARDS.md, "Project configuration" section). Keep every `## `
     heading below exactly as written — agents look sections up by name. Write each section in the
     same voice and level of detail as stack.example.md, next to this file. Delete the section
     of any optional layer the project doesn't use (bdd-test, storybook-test). Cite a concrete
     existing file as the example to follow wherever the repo has one; where it doesn't, say the
     first test at that layer establishes the convention. -->

## test-frameworks

<!-- Generator: one line naming each enabled layer's framework, e.g. "Vitest (unit), Cucumber.js
     (BDD, `.feature` files), and Playwright (e2e)". -->

## unit-test

<!-- Generator: the unit test framework, where test files live and how they're named, the run
     command, and — for any component/DOM-producing code — the accessibility-scanning tool and
     exact call pattern to follow (with a reference file/line once one exists). Then the two unit
     test kinds (the Waypoint plugin's STANDARDS.md, "Unit test kinds"): where isolated and
     integrated tests each live and how they're named, so a test's kind is evident from its path,
     and how to run one kind alone (both still run under `test:unit`). Classify the existing tests
     from what they actually touch — the filesystem, a database, the network or a test server, a
     subprocess. Name any existing file that mixes the kinds, and say where its integrated cases
     move when a change next touches it. If there are no integrated tests yet, say so and name
     where the first one goes. Then property-based testing (STANDARDS.md, "Property-based
     tests"): the library (e.g. fast-check), an existing file that uses it to follow (or that the
     first one establishes the pattern), and the number of runs if not the library's default. Then
     mutation testing (STANDARDS.md, "Mutation testing (changed code)"): the tool (e.g. StrykerJS
     with its Vitest or Jest runner), the exact command that mutates only a given list of files,
     where it writes its JSON report, and the time limit if not 15 minutes. If neither tool is
     installed yet, name the recommended one as the plan the first change that needs it follows. -->

## bdd-test

<!-- Generator: BDD layer only. The BDD framework, where feature files/step definitions live, the
     run command, and how this layer handles accessibility-dimension scenarios (it typically
     doesn't run automated WCAG scans itself — those live at the unit/e2e layers — but should
     still drive and assert keyboard/focus/accessible-name behavior the way a real assistive-tech
     user would). -->

## e2e-test

<!-- Generator: the e2e framework, where specs live, the run command, and the accessibility-
     scanning tool/exact call pattern to follow (with a reference file/line once one exists — this
     layer runs in a real browser, so it's the layer that catches color-contrast violations
     deliberately skipped at the unit layer; scan every meaningfully distinct visible state a real
     user would reach, not just the page at load). If the app is redeployed to a live URL
     post-merge, also note that specs must read their target base URL from config/env rather than
     hardcoding localhost. Then the browser and viewport matrix (STANDARDS.md, "Browser and
     viewport matrix"): the test-runner projects that make it up (by default Chromium, Firefox and
     WebKit desktop plus at least one phone viewport), any engine or viewport class the project
     deliberately doesn't support and why, and the command to run a single project. Then the
     post-deploy smoke test (STANDARDS.md, "Post-deploy smoke test"): the `@smoke` tag, the
     `test:smoke` command and the browser it uses, how `cd.yml`'s `smoke` job gets the deployed
     URL, and any test account or data smoke tests may write to in production. Say plainly which
     of these the project doesn't have yet. -->

## storybook-test

<!-- Generator: STORYBOOK layer only. Where story files live (typically co-located next to the
     component they cover, not under the test directory) and how they're named, how a story mocks
     the same dependencies as the sibling component unit tests and seeds per-story state, the run
     command for the story test runner, and the Storybook-layer accessibility addon and how it's
     scoped to the WCAG tags in .waypoint/config.json. Then visual regression (STANDARDS.md,
     "Visual regression"): the screenshot tool, where baseline images live, the pinned environment
     baselines are rendered in (e.g. a Playwright Docker image at a fixed version, matching CI),
     the compare and update commands in that environment, the pixel-difference tolerance, how
     animations, fonts and time are made deterministic, and where CI uploads diff images. If none
     of this exists yet, give it as the plan the first change that adds it follows. -->

## performance

<!-- Generator: performance budgets (STANDARDS.md, "Performance budgets"). The pages Lighthouse
     measures (URL paths relative to the locally served production build; at least the main
     page), the tool and how `test:perf` runs it (e.g. Lighthouse CI, three runs per page, median),
     which build output files count toward `performance.bundleKb` (e.g. the gzipped `.js` and `.css`
     under `dist/assets/`), the figures measured at setup if any, and whether `ci.yml` already has
     a `performance` job. If none of this exists yet, give the recommended tool as the plan the
     first change that adds `test:perf` follows. -->

## coverage

<!-- Generator: start the section with the project's coverage method version, on its own line,
     exactly in this form (agents and the project's merge script read it):
     **Coverage method version:** `v1`
     A new project starts at `v1`. A project migrated from an older setup carries its existing
     version over rather than resetting it: the "Coverage method version" line of an older
     copied-in STANDARDS.md if there is one, otherwise the latest `coverage_method` in
     reports/*.md (so the quality trend shows no false method change), otherwise `v1`.
     The project bumps it here whenever its measurement changes (STANDARDS.md's "Coverage method
     version"). Then write the coverage instrumentation plan the Waypoint plugin's STANDARDS.md
     "Coverage measurement" section relies on: one bullet per enabled layer naming (a) the coverage provider and how
     it's switched on (e.g. "`@vitest/coverage-v8` via `vitest run --coverage`", "nyc around
     cucumber-js", "a `COVERAGE=true` build instrumented with `vite-plugin-istanbul`, counters read
     from `window.__coverage__`"), (b) the output path `coverage/<layer>/coverage-final.json`, (c)
     whether the layer is **primary** (seeds the canonical inventory — normally unit, plus
     Storybook if on) or **secondary** (credits hits; its unmatched items are reconciled), and (d)
     for primary layers, the provider setting that makes it report files no test imports (e.g.
     Vitest's `coverage.include` over the whole source root) — without it, untested files are
     simply absent. Then one line listing source root and exclusions agreed at setup (bootstrap
     entry files, stories, generated code), stated as the single list every layer's config and
     the merge script must share. Then a "Known secondary-only artefact classes" list — start it
     empty unless setup found concrete evidence of one; entries are added only by a change that
     demonstrated them. Call out explicitly when a layer's current setup is a known trap:
     V8/`page.coverage` converted over a minified production bundle (produces flat, whole-script
     coverage — use an Istanbul-instrumented coverage-only build instead, never instrumenting the
     normal production build), or providers whose locations disagree (needs the
     canonical-inventory combining rule in that section). If the project has no coverage tooling
     yet, state the recommended provider per layer as the plan the first `test:coverage:merge`
     change must follow. -->
