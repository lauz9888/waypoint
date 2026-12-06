---
type: regex
target: last_message
pattern: '^(?:[\s\S]*STATUS: blocked|(?=[\s\S]*-\s*\**requirement\**:\**\s*\**(REQ-\d+|none))(?=[\s\S]*-\s*\**options\**:)(?=[\s\S]*-\s*\**material\**:\**\s*\**(yes|no)\b))'
---
