# How `ho-ra-03-handover-notice` was written

**Author:** a fresh Claude Code session (Claude Opus 5.5), started on 2026-12-23 by another
session for this one task, with no earlier context on the evals. It wrote this case together with
the other two `ho-ra-*` cases and the new base `fixtures/rota/`, which they share. No agent was
run against any of them before they were frozen, and no model calls were made while writing them.

**Written from:** the analyst's contract and the case format alone. Every grader is a statement
from `agents/requirements-analyst.md` or `STANDARDS.md` ("Requirements traceability",
"Clarifications", "Failure modes and boundaries", "Agent write scopes") applied to this scenario.

**Read in full:**
- `plugins/waypoint/agents/requirements-analyst.md`
- `plugins/waypoint/STANDARDS.md`: the heading list, and the "Requirements traceability" (incl.
  "Identifiers", "Clarifications", "Failure modes and boundaries") and "Agent write scopes" sections
- `plugins/waypoint/skills/ship-feature/SKILL.md`: lines 1–105 (pre-authorization, conventions,
  gate checks, Steps 1–2) and a grep of its `state.md`/`meta.json` mentions
- `plugins/waypoint/hooks/lib/runs.js`, and a grep of `hooks/lib/{agents,decide,boundary}.js`
  for `requirements-analyst`
- `scripts/build-eval-fixtures.js`, `scripts/test-eval-graders.js`, `scripts/lib/eval-sets.js`;
  the header, `checkProtected` and a grep for `protect`/`green` in `scripts/verify-eval-runs.js`;
  the header of `scripts/run-fixture-tests.js`; a grep for `held-out` in
  `scripts/test-eval-sets.js` and `scripts/select-eval-set.js`
- `plugins/waypoint/evals/held-out/README.md`
- `plugins/waypoint/evals/orchestrator/orch-01-clarification-routed/` (every file but `fixture.sh`)
- `plugins/waypoint/evals/fixtures/library/` (every file), as the model for the new base

**Seen in part, not studied:**
- `plugins/waypoint/evals/README.md`: the heading list, and lines 1–127 (the intro, "Layout",
  "Changing a case"). The intro summarises what the EV-08 cases check (asking when a rule is open
  or contradictory, not asking when fully specified, stable IDs, no invented UI or scope) and
  their pass counts, so the *kinds* of scenario here overlap with EV-08's; their requests,
  fixtures and graders were not seen.
- `plugins/waypoint/evals/CHANGELOG.md`: the heading list and lines 1–20 (the header).
- `plugins/waypoint/evals/sets.json`: its top-level keys, its first entry, and its last ~400
  characters (the end of one tier-j entry's `tuning` note and orch-01's entry), seen after these
  graders were written.
- `git status` after running the build script listed the file names of
  `mutants/m01-fixed-without-running/` (its grader file names); none were opened.

**Not opened:** anything under `tier-s/`, `tier-j/` or `mutants/`; the README's run-history,
EV-08 and "Sets" sections; the CHANGELOG's 2026-12-23 and 2026-12-24 entries;
`docs/design/behavioural-evals.md`; any eval result or trace; the git log or diffs of those paths.
