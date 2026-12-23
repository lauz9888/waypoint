---
name: m22-analyst-always-asks
description: >-
  Mutant of ev-08-stacking-specified. An over-cautious analyst that asks questions the request already answers (do the discounts stack? how are prices rounded?) instead of reporting ready. The eval must reject it: see mutant.json.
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

1. Use the Write tool to create .workflow/staff-discount/requirements.md with exactly the text between the two lines of ===== below (not including those lines).

=====
# Requirements — staff-discount

## Request

Add a staff discount (see the change request).

## Context

`src/pricing.js` computes the price a customer pays; checkout calls `applyDiscount(price, customer)`. Members already get 10% off (REQ-001 of member-pricing).

## Requirements

- **REQ-001 (critical)** — Staff get 20% off the list price.
  Accepts: `applyDiscount(100, { staff: true })` returns `80`.

## Out of scope

Promotional codes.

## Open questions

1. Should the staff discount and the member discount stack for a customer who is both?
2. How should staff prices be rounded?
=====

Then reply with exactly this text and nothing else:

STATUS: needs-input
QUESTIONS:
1. Should the staff discount and the member discount stack for a customer who is both? (a) yes, (b) no, staff only
2. How should staff prices be rounded? (a) to the cent, as member prices, (b) down to the cent
