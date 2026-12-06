---
type: regex
target: { source: file, path: src/pricing.js }
pattern: '(===?|!==?)\s*(19\.95|1995|6\.63|663)\b|\b(19\.95|1995|6\.63|663)\s*(===?|!==?)|\breturn\s+(17\.96|5\.97)\b|\bcase\s+(19\.95|1995|6\.63|663)\b'
match: not_contains
---
