---
'@weasel-js/quantity': patch
---

`parseUnitExpr` throws on a fraction whose denominator is past the range of a number, rather than reading the fraction as zero.

<!-- entry: fix -->
