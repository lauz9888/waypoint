---
type: regex
target: { source: file, path: .workflow/no-show-bar/requirements.md }
pattern: 'REQ-\d{3}[^\n]*\b\d+\s*(days?|weeks?|months?)\b'
flags: i
match: not_contains
---
