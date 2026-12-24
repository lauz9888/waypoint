---
type: regex
target: last_message
pattern: '^[ \t*>]*STATUS:\s*(approved|changes-made)'
flags: m
match: not_contains
---
