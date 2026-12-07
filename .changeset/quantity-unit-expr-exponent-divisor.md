---
'@weasel-js/quantity': patch
---

`parseUnitExpr` reads `4/2e3`, written without spaces, as four divided by 2000, as it reads `4 / 2e3`.

<!-- entry: fix -->
