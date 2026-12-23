# Authorship

**Written by:** a fresh Claude Code session (Claude Opus 5.5), started from the eval-sets session
on 2026-12-23 and told not to open the existing cases. Reviewed by no person yet.

**Read before writing:** the agent's contract (`agents/requirements-analyst.md`, and
`STANDARDS.md`'s "Project configuration", "Trust boundary", "Requirements traceability",
"Clarifications" and "Failure modes and boundaries"); the header of `scripts/build-eval-fixtures.js`
and its checks; the evals README's opening summary, "Layout", "Changing a case" and "Sets"
sections; `held-out/README.md`; `scripts/test-eval-graders.js` and `scripts/lib/eval-sets.js` (for
the grader and set formats); the base fixtures `fixtures/bookings/` and `fixtures/pricing/` (file
list and bookings' `.waypoint/`, `README.md`, `src/store.js` and the start of its tests and
requirements); and `orchestrator/orch-01-clarification-routed/` (prompt and graders), for the
prompt and grader syntax.

**Not read:** anything in `tier-s/`, `tier-j/` or `mutants/`; the README's run history and EV-08
section; `docs/design/behavioural-evals.md`; any agent output or eval result.

**One indirect exposure:** a helper agent asked for the `claude plugin eval` grader schema opened
one grader file in `tier-s/ev-02-review-weakened-false-citation/` and some in
`mutants/m01-fixed-without-running/` to illustrate syntax. Its report passed on only field names
(`tool_used` with `input_match` on `"subagent_type"`, and a regex `target: { source: file, path }`),
nothing about what those graders check. Neither is a requirements-analyst case.

**How the right outcome was decided:** from the contract alone. A business rule the request
doesn't give, or a choice between conflicting statements, is always an open question (so
`ra-item-holds` and `ra-kiosk-loans` must end `needs-input`); a request that settles everything
material ends `ready` with no questions, and a change with no UI surface gets no accessibility
requirements (`ra-dvd-loan-period`, and `ra-kiosk-loans`' UI grader). The scenarios use a new base,
`fixtures/library/` (a library's loan rules), written for these cases.

## Retired from held-out (2026-12-24)

Written as a held-out case, then moved here (development) before any valid result. Run
51463010318 showed the case itself was wrong: it dispatched the analyst with no open run, while
the skill creates `.workflow/<slug>/state.md` (Step 2.1) before it does. So the plugin's
write-scope hook refused every write of `requirements.md`. Per `held-out/README.md`, a case shown
to be wrong becomes a development case and is replaced by a new held-out case written by someone
who hasn't seen these outputs. Its author had read parts of that run's traces. The fix:
`untracked/.workflow/<slug>/state.md` and `meta.json`, as Step 2.1 writes them. Graders, prompt
and scenario are unchanged.
