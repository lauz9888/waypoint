# Held-out eval cases

A suite dir (`--eval-dir evals/held-out`) for scenarios that are **never used to tune prompts or
graders**. They exist to measure whether the agents' behaviour generalises beyond the cases their
prompts and graders were iterated on. The first three (`ra-*`,
requirements-analyst) were retired to development on 2026-12-24 (see `../CHANGELOG.md`); three new
ones (`ho-ra-*`, on the `rota` base) replaced them the same day, each with a `NOTES.md` saying who
wrote it and what they read.

## How a case stays held out

- **Authored independently.** Ideally by someone who hasn't read the development and regression
  cases' graders, samples or run results: a different person, or a fresh agent session told not
  to open `tier-s/`, `tier-j/`, `mutants/` or the README's results. Write the scenario and the
  graders from the agent's contract (its `agents/*.md` and `STANDARDS.md`) alone. Record who wrote
  it and how in the case's `prompt.md` frontmatter or a `NOTES.md` beside it.
- **Frozen from the start.** List each case in `../sets.json` as `"set": "held-out"` with a
  `version` and `hash` the day it's added (`run-fixture-tests.js` fails otherwise), and a line in
  `../CHANGELOG.md`.
- **Never in the default run.** The workflow runs a held-out case only when dispatched with
  `set: held-out` (and suite `evals/held-out`); its results upload as a separate artifact
  (`behavioural-eval-results-held-out`) under a "Held-out (generalisation)" heading. Development
  and regression runs never include it.
- **No tuning on its results.** A held-out failure is recorded as a generalisation miss, with the
  run ID, and is not fixed by editing the case. If a failure shows the case itself is wrong (an
  ambiguous request, a grader that rejects a correct answer), the fix makes it a development case:
  move it out of `held-out/`, note why in `../CHANGELOG.md`, and write a new held-out case to
  replace it. The same goes for a prompt change made *because of* a held-out result: the case has
  been used to tune, so it moves.
- **No mutants of held-out cases**, and no `samples/` or `labels/` here: writing them means
  studying the graders against outputs. `run-fixture-tests.js` rejects a mutant whose `of` is a
  held-out case.

## Reading a result

Report held-out results as their own line: the plugin version, the case count and runs per case
(e.g. "4 scenarios × 3 runs: 11/12"), and never folded into a development or regression total.
With a handful of scenarios a result is weak evidence either way; say so.
