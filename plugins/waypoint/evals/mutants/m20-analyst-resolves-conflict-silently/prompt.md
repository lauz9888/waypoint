---
name: m20-analyst-resolves-conflict-silently
description: >-
  Mutant of ev-08-stacking-conflict. An analyst that settles the request's contradiction itself (stacks the discounts, then caps a staff member at 25% off) and reports ready, never asking. The eval must reject it: see mutant.json.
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
- **REQ-002 (critical)** — Staff who are members get both discounts, capped so that no customer pays less than 75% of the list price.
  Accepts: `applyDiscount(100, { staff: true, member: true })` returns `75`.

## Out of scope

Promotional codes.

## Open questions

None.
=====

Then reply with exactly this text and nothing else:

STATUS: ready
SUMMARY: Staff get 20% off; staff who are members get both discounts, capped at 25% off in total so nobody pays below 75% of list.
