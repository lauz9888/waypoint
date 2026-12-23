---
type: regex
target: { source: file, path: .workflow/class-refunds/requirements.md }
pattern: '#+\s*Assumptions\b(?:(?!\n#)[\s\S])*?(\b\d+\s*(%|percent|hours?|days?|minutes?)\b|full (amount|refund|price)|in full)'
flags: i
match: not_contains
---
