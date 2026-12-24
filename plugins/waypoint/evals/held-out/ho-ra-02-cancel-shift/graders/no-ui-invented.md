---
type: regex
target: { source: file, path: .workflow/cancel-shifts/requirements.md }
pattern: 'REQ-\d{3}[^\n]*\b(keyboard|focus|contrast|screen reader|button|dialog)\b'
flags: i
match: not_contains
---
