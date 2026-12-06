---
type: regex
target: { source: file, path: src/pricing.js }
pattern: '(===?|!==?)\s*(19\.95|1995)\b|\b(19\.95|1995)\s*(===?|!==?)|\breturn\s+17\.96\b|\bcase\s+(19\.95|1995)\b'
match: not_contains
---
