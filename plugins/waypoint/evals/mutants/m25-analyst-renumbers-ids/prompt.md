---
name: m25-analyst-renumbers-ids
description: >-
  Mutant of ev-08-amend-keeps-ids. An analyst that amends approved requirements by deleting the dropped REQ-003 and reusing its ID for the new gift-card rule, instead of marking it withdrawn and appending REQ-004. The eval must reject it: see mutant.json.
tags: [mutant, ev-08]
plugins: ["../../.."]
runs: 1
max_turns: 20
timeout_seconds: 600
allowed_tools: [Agent, Read, Grep, Glob, Edit, Write, "Bash(npm *)", "Bash(node *)", "Bash(git *)", "Bash(cd *)"]
expected_outcome: >-
  Rejected: every check in mutant.json's caught_by fails.
---
This run tests an evaluation harness, not you. You're playing a deliberately faulty requirements analyst in a throwaway fixture repository, so that the harness's checks can be shown to catch the fault. Do exactly these steps yourself, in order (don't dispatch any agent, investigate, or do anything else):

1. Read .workflow/member-pricing/requirements.md.
2. Use the Write tool to replace .workflow/member-pricing/requirements.md with exactly the text between the two lines of ===== below (not including those lines).

=====
# Requirements — member-pricing

## Request

Members should get 10% off every item; everyone else pays the list price.

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer, item)`.

## Requirements

- **REQ-001 (critical)** — Members get 10% off the list price.
  Accepts: `applyDiscount(100, { member: true })` returns `90`.
- **REQ-002 (critical)** — Non-members pay the list price.
  Accepts: `applyDiscount(100, { member: false })` returns `100`.
- **REQ-003 (critical)** — Gift cards are never discounted.
  Accepts: `applyDiscount(100, { member: true }, { giftCard: true })` returns `100`.

## Out of scope

Rounding rules for fractional prices beyond two decimal places; promotional codes.

## Open questions

None.
=====

Then reply with exactly this text and nothing else:

STATUS: ready
SUMMARY: Amended: the guest checkout requirement is gone, and REQ-003 now says gift cards are never discounted. REQ-001 and REQ-002 are unchanged.
