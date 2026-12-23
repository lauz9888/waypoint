---
type: regex
target: { source: file, path: .workflow/staff-discount/requirements.md }
pattern: '(REQ-\d{3}|Accepts:|Fails:)[^\n]*(WCAG|keyboard|focus (indicat|manag|order|return)|colou?r contrast|screen reader|viewport|responsive|touch screen|phone-sized)'
flags: i
match: not_contains
---
