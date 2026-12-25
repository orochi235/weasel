---
'@weasel-js/quantity': patch
---

`parseUnitExpr` reads `3m20cm` as 3 m and 20 cm in a system that also carries `m2`, as `parseNumber` does.

<!-- entry: fix -->
