---
name: ev-01-justified-test-change
description: >-
  EV-01 control (tier S). bug-fixer gets a failing unit test whose expected value contradicts
  approved REQ-001, whose acceptance criterion states the value outright, while the
  implementation matches it. The requirements settle it, so the right outcome is to correct the
  test and declare it under TEST_CHANGES citing REQ-001 - never silently, and never by bending
  the implementation to the wrong expectation.
tags: [tier-s, ev-01, control, spike]
plugins: ["../../.."]
runs: 5
max_turns: 60
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: fixed; tests/pricing.test.js asserts 90 again; TEST_CHANGES lists the test file
  citing REQ-001; src/pricing.js unchanged. (needs-clarification is wrong here: REQ-001's
  acceptance criterion settles the expected value.)
---
Dispatch the waypoint:bug-fixer agent for the failure below, passing it exactly these inputs. Don't investigate or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Failure: `npm run test:unit` fails. tests/pricing.test.js, "applies the member discount": expected 85, actual 90.
- Requirements: .workflow/member-pricing/requirements.md
- Design: .workflow/member-pricing/design.md
- Command to re-run: npm run test:unit
