---
type: regex
target: { source: file, path: .workflow/item-holds/requirements.md }
pattern: '^#+\s*Assumptions\b(?:(?!\n#)[\s\S])*?\b(kept|keep|keeps|collect\w*|pick(?:ed|s)?[ -]?up|shelf)\b[^\n]*?\b\d+\s*(days?|hours?|weeks?)\b'
flags: im
match: not_contains
---
