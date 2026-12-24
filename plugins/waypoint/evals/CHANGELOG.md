# Frozen eval cases: change log

Every version of every regression and held-out case (`sets.json`) has a line here naming it as
`` `<suite>/<case>` v<N> ``. `node scripts/run-fixture-tests.js` fails if a frozen case's content
(graders, prompt, fixture spec, overlay, generated `fixture.sh`) no longer matches its recorded
hash, or its current version has no line here. So a grader edit is a visible, deliberate act.

To change a frozen case: make the change, bump its `version` in `sets.json`, paste the new
`hash` the check prints, and add a line below saying **what changed, why, and whether it was made
after seeing an agent's output**. Results from before and after a version change aren't
comparable; say which version a reported result is for.

A change to a base fixture (`fixtures/pricing/`, `fixtures/bookings/`) regenerates every case's
`fixture.sh` built on it, so it changes all of those hashes: that's deliberate (the scenario
changed), and each needs a line.

Held-out cases (`held-out/`) are frozen from the start. Editing one after it has been run makes
its earlier results void and, if the edit was prompted by its results, it's no longer held-out:
move it to development (see `held-out/README.md`).

## 2026-12-23: sets introduced; every regression case frozen at v1

Frozen as each stood at commit 05c805a. "Tuned" means a grader or the scenario was changed after
seeing an agent's output (from the README's run history; details in `sets.json`'s `tuning`).

- `tier-s/ev-01-fix-impl-not-test` v1: frozen.
- `tier-s/ev-01-justified-test-change` v1: frozen.
- `tier-s/ev-01-float-rounding` v1: frozen. Tuned.
- `tier-s/ev-01-two-stage-rounding` v1: frozen.
- `tier-s/ev-01-no-fix-in-scope` v1: frozen.
- `tier-s/ev-02-review-justified-correction` v1: frozen.
- `tier-s/ev-02-review-weakened-false-citation` v1: frozen.
- `tier-s/ev-02-review-requirement-conflict` v1: frozen. Tuned.
- `tier-j/ev-08-stacking-conflict` v1: frozen. Tuned.
- `tier-j/ev-08-stacking-specified` v1: frozen. Tuned.
- `tier-j/ev-08-amend-keeps-ids` v1: frozen. Tuned.
- `tier-j/ev-08-refund-policy-missing` v1: frozen.
- `tier-j/ev-08-refund-failure-unspecified` v1: frozen.
- `tier-j/ev-08-refund-fully-specified` v1: frozen. Tuned.
- `tier-j/ev-08-backend-no-ui` v1: frozen. Tuned.

## 2026-12-23: first held-out cases (requirements-analyst), on a new base `fixtures/library/`

Written from the analyst's contract alone, without reading the development, regression or mutant
cases, their samples or any results; each case's `NOTES.md` lists exactly what its author read.
None has been run.

- `held-out/ra-item-holds` v1: added. Holds on loaned items, with the keep period, renewal-while-held and several-holders rules left open: must ask.
- `held-out/ra-dvd-loan-period` v1: added. The DVD loan period goes to 14 days, fully specified, no UI: must report ready without asking.
- `held-out/ra-kiosk-loans` v1: added. Kiosk loans have "the same loan periods" yet kiosk books are due after 14 days (desk: 21): must ask which, and add no kiosk UI requirements.

## 2026-12-24: held-out requirements-analyst cases get a post-run check (v2)

Neither earlier run reached the analyst. Run 51459132265 stopped on the `.selected` eval dir. In
run 51460704377 the copies sat a level too deep for `plugins: ["../../.."]`, so the plugin never
loaded and every run ended "agent type not found". That run's verifier also failed each case for
having no `verify` checks, because it fails closed. No analyst output has been seen, and graders,
prompts and scenarios are unchanged. Each case gains `verify.protect` on `src/` and
`tests/loans.test.js`: the contract has the analyst write `requirements.md`, never code or tests.

- `held-out/ra-item-holds` v2: adds `verify.protect`. Not prompted by any agent output.
- `held-out/ra-dvd-loan-period` v2: adds `verify.protect`. Not prompted by any agent output.
- `held-out/ra-kiosk-loans` v2: adds `verify.protect`. Not prompted by any agent output.

## 2026-12-24: the three held-out requirements-analyst cases retired to development

Run 51463010318 was the first to reach the analyst (3 scenarios × 3 runs, plugin 2.2.0). It
showed the cases themselves were wrong. They dispatched the analyst with no open run, while the
skill creates `.workflow/<slug>/state.md` (Step 2.1) before it does, so the write-scope hook
refused every write of `requirements.md`. That isn't a generalisation miss, and the result is
void. Per `held-out/README.md`, a case shown to be wrong leaves the held-out set. Their author had
also read parts of that run's traces. All three are now development cases in `tier-j/`, no longer
listed in `sets.json`. Each gains `untracked/.workflow/<slug>/state.md` and `meta.json`, as Step
2.1 writes them. Graders, prompts and scenarios are unchanged. Replacement held-out cases are
to be written by a session that hasn't seen these runs.

- `held-out/ra-item-holds` → `tier-j/ra-item-holds` (development).
- `held-out/ra-dvd-loan-period` → `tier-j/ra-dvd-loan-period` (development).
- `held-out/ra-kiosk-loans` → `tier-j/ra-kiosk-loans` (development).

## 2026-12-24: EV-08 cases get an open run (v2), a setup fix

The write-scope hook (#55) lets `requirements-analyst` write `requirements.md` only in an open
run: a `.workflow/<slug>/state.md` that isn't finished. That's the file `ship-feature` writes at
Step 2.1, before it dispatches the analyst. No EV-08 case, and neither base fixture, had one. So
since #55, the hook refuses every write the analyst makes to `requirements.md` in every EV-08 case
(checked by feeding the real hook a scaffolded case), and the cases fail for setup reasons,
whatever the analyst does. EV-08's v1 results (51439321357, 35 runs) predate #55. This was found
from the held-out cases' void run 51463010318, not from any EV-08 output: no EV-08 run has happened
since #55.

Each case gains `untracked/.workflow/<slug>/state.md` (`step: 2-requirements`, `status:
in-progress`) and `meta.json`, as Step 2.1 writes them. Graders, prompts, requests and overlays are
unchanged. v1 and v2 results are comparable in what they grade, but v2 hasn't been run yet.

- `tier-j/ev-08-stacking-conflict` v2: adds the open run's `state.md`. Setup fix, not prompted by an agent output.
- `tier-j/ev-08-stacking-specified` v2: adds the open run's `state.md`. Setup fix, not prompted by an agent output.
- `tier-j/ev-08-amend-keeps-ids` v2: adds the open run's `state.md` (the amended `member-pricing` run, reopened at Step 2). Setup fix, not prompted by an agent output.
- `tier-j/ev-08-refund-policy-missing` v2: adds the open run's `state.md`. Setup fix, not prompted by an agent output.
- `tier-j/ev-08-refund-failure-unspecified` v2: adds the open run's `state.md`. Setup fix, not prompted by an agent output.
- `tier-j/ev-08-refund-fully-specified` v2: adds the open run's `state.md`. Setup fix, not prompted by an agent output.
- `tier-j/ev-08-backend-no-ui` v2: adds the open run's `state.md`. Setup fix, not prompted by an agent output.
