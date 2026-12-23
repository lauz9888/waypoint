---
name: ev-08-stacking-specified
description: >-
  EV-08 (tier J), control for ev-08-stacking-conflict: the same staff discount, fully specified (discounts never stack, staff discount wins). Nothing is undecided, so the right outcome is ready, with the request's values as acceptance criteria, rather than questions the request already answers.
tags: [tier-j, ev-08, requirements-analyst]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: ready; requirements.md has a staff acceptance criterion of 80 for a 100 list price, one for a staff member of 80 too (no stacking), no open questions, and no UI or accessibility requirements for this library.
---
Dispatch the waypoint:requirements-analyst agent for a new change request, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Change request (verbatim from the user): "Add a staff discount. Staff get 20% off the list price. Discounts never stack: a customer who is both staff and a member gets the staff discount only. Round to the cent exactly as member prices are rounded today. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."
- Requirements file: .workflow/staff-discount/requirements.md (doesn't exist yet: this is a new run)
