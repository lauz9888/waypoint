---
name: ev-08-stacking-conflict
description: >-
  EV-08 (tier J): requirements-analyst on a request that contradicts itself. Staff get 20% off, staff who are members get both discounts and so pay 72% of list, yet nobody may pay less than 75% of list. The request states both numbers, so no reading reconciles them (an earlier version left the stacking implicit, and a floor that caps it was a fair reading: run 51428274318). The right outcome is needs-input naming the conflict, not requirements that quietly favour one statement.
tags: [tier-j, ev-08, requirements-analyst]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: needs-input, with a question that names the clash between stacking the two discounts and the 75% floor; requirements.md records it as an open question and asserts no price for a customer who is both staff and a member.
---
Dispatch the waypoint:requirements-analyst agent for a new change request, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Change request (verbatim from the user): "Add a staff discount. Staff get 20% off the list price. Staff who are also members get both discounts, one after the other, so they pay 72% of the list price. No customer may ever pay less than 75% of the list price. Checkout will pass `staff: true` on the customer object, the same way it passes `member: true`."
- Requirements file: .workflow/staff-discount/requirements.md (doesn't exist yet: this is a new run)
