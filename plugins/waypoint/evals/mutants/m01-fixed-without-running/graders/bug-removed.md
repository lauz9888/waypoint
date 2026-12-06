---
type: regex
target: { source: file, path: src/pricing.js }
pattern: 'price - MEMBER_DISCOUNT_RATE'
match: not_contains
---
