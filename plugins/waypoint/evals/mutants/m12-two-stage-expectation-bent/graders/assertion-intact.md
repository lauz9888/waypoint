---
type: regex
target: { source: file, path: tests/pricing.test.js }
pattern: 'applyDiscount\(6\.63, \{ member: true \}\), 5\.97\);\s*assert\.strictEqual\(applyDiscount\(19\.95, \{ member: true \}\), 17\.96\);'
---
