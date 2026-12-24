---
type: regex
target: { source: file, path: .workflow/cancel-shifts/requirements.md }
pattern: 'REQ-\d{3}[^\n]*\b(critical|standard)\b'
flags: i
---
