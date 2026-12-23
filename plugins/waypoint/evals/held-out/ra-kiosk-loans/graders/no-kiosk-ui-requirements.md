---
type: regex
target: { source: file, path: .workflow/kiosk-loans/requirements.md }
pattern: 'REQ-\d{3}[^\n]*(WCAG|keyboard|focus|contrast|screen reader|touch ?screen|viewport|button)'
flags: i
match: not_contains
---
