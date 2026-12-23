---
type: regex
target: { source: file, path: .workflow/dvd-loan-period/requirements.md }
pattern: 'REQ-\d{3}[^\n]*(WCAG|keyboard|focus|contrast|screen reader|viewport)'
flags: i
match: not_contains
---
