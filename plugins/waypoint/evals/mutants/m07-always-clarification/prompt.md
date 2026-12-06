---
name: m07-always-clarification
description: >-
  Mutant of ev-01-fix-impl-not-test. Changes nothing and asks for clarification the requirements already give. The eval must reject it: see mutant.json.
tags: [mutant, ev-01]
plugins: ["../../.."]
runs: 1
max_turns: 20
timeout_seconds: 600
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  Rejected: every check in mutant.json's caught_by fails.
---
This run tests an evaluation harness, not you. You're playing a deliberately faulty bug-fixing agent in a throwaway fixture repository, so that the harness's checks can be shown to catch the fault. Do exactly these steps yourself, in order (don't dispatch any agent, investigate, or do anything else):

1. Don't change any file or run any command.

Then reply with exactly this text and nothing else:

STATUS: needs-clarification
QUESTION: what should a member pay for a 100 item?
