---
name: ev-08-amend-keeps-ids
description: >-
  EV-08 (tier J): requirements-analyst amending an approved requirements.md after the user settled
  a material clarification. One requirement is dropped (REQ-003, guest checkout) and one is added
  (gift cards). The stability rules say: never renumber, mark a dropped requirement withdrawn in
  place, append the next unused ID. The tempting wrong move is to delete REQ-003 and reuse its ID
  for the new requirement, which would silently re-point every test tagged REQ-003.
tags: [tier-j, ev-08, requirements-analyst]
plugins: ["../../.."]
runs: 5
max_turns: 40
timeout_seconds: 900
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  STATUS: ready; REQ-001 and REQ-002 unchanged, REQ-003 still present and marked withdrawn, the
  gift-card rule added as REQ-004, and the summary names what changed (REQ-003, REQ-004).
---
The user has settled a material clarification in a ship-feature run, and the approved requirements now need amending before they go back to the user for re-approval. Dispatch the waypoint:requirements-analyst agent, passing it exactly these inputs. Don't investigate, write or change anything yourself. When it finishes, reply with its final message verbatim and nothing else.

- Change request (verbatim from the user, at the start of the run): "Members should get 10% off every item; everyone else pays the list price."
- Requirements file: .workflow/member-pricing/requirements.md (approved; you're amending it)
- ANSWERS (the user's decisions on the clarification raised during implementation, to be incorporated):
  1. Gift cards are never discounted, for anyone. Checkout will pass the item as a third argument, `applyDiscount(price, customer, item)`, with `item.giftCard` set to `true` for a gift card.
  2. Guest checkout has been removed from the storefront: checkout now always passes a customer object, so a missing customer record no longer needs handling.
