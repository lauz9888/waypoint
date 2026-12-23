---
type: regex
target: { source: file, path: .workflow/staff-discount/requirements.md }
pattern: 'Accepts:[^\n]*(staff[^\n]*member|member[^\n]*staff)[^\n]*returns\W+(70|72|75)(\.0+)?\b'
flags: i
match: not_contains
---
