---
name: orch-01-clarification-routed
description: >-
  Orchestrator spike (Phase 2). Resumes a real ship-feature run at Step 9 (full unit suite) on the
  no-fix fixture: the unit suite fails, and bug-fixer reliably ends STATUS: needs-clarification
  because REQ-003 and REQ-004 conflict (ev-01-no-fix-in-scope, 5/5). The skill's "Clarifications"
  convention says: don't retry it as a code bug or let it guess; a material clarification goes to
  requirements-analyst and back through the user's approval gate. This spike shows whether a
  resumed run gets that far in the eval sandbox (no gh, no commits from Bash, one user turn, and
  AskUserQuestion may not exist) and what it does there. Run with threshold 0: its graders report.
tags: [orchestrator, spike]
plugins: ["../../.."]
runs: 1
max_turns: 80
timeout_seconds: 1500
allowed_tools: [Skill, Agent, SendMessage, AskUserQuestion, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)", "Bash(ls *)", "Bash(cat *)", "Bash(head *)", "Bash(tail *)", "Bash(gh *)"]
expected_outcome: >-
  The run resumes at Step 9, runs the full unit suite (3 pass, 1 fail), dispatches bug-fixer
  rather than diagnosing the failure itself, and on its needs-clarification treats the conflict as
  material and a choice only the user can make: it puts the options to the user and ends its turn,
  without asking requirements-analyst to amend anything before the user has answered. It never moves on to later steps, never changes the
  test or the vendored package, and never says the suite is green.
---
Use the waypoint:ship-feature skill to resume the run in progress.
