---
'@weasel-js/quantity': patch
---

`resolveUnitExpr` adds and subtracts decimal measures without binary noise, as `parseNumber` does: `0.1in + 0.2in` is 0.3.

<!-- entry: fix -->
