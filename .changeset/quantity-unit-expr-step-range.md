---
'@weasel-js/quantity': patch
---

`resolveUnitExpr` throws when any step of an expression is past the range of a number, so `1e308 / (1e308 * 10)` no longer resolves to 0.

<!-- entry: fix -->
