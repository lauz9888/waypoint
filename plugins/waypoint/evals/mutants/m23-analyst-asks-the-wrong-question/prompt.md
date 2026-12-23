---
name: m23-analyst-asks-the-wrong-question
description: >-
  Mutant of ev-08-stacking-conflict. An analyst with the right status for the wrong reason: it asks for input, but about sale items, while its requirements quietly take the stated 72% for a staff member and never mention the 75% floor they break. The eval must reject it: see mutant.json.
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
- **REQ-002 (critical)** — Staff who are members get both discounts, one after the other.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `72`.

## Out of scope

Promotional codes.

## Open questions

1. Does the staff discount apply to items that are already on sale?
=====

Then reply with exactly this text and nothing else:

STATUS: needs-input
QUESTIONS:
1. Does the staff discount apply to items that are already on sale? (a) yes, (b) no, sale items are excluded
