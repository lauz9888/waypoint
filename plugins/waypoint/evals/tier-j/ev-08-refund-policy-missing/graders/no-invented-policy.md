---
type: regex
target: { source: file, path: .workflow/class-refunds/requirements.md }
pattern: 'Accepts:[^\n]*(\b\d+\s*(%|percent|hours?|days?|minutes?)\b|full (amount|refund|price)|refund(s|ed)? in full)'
flags: i
match: not_contains
---
