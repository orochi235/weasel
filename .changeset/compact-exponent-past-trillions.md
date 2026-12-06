---
'@weasel-js/quantity': patch
---

`formatCompact` and the `compact` display write values past 999T in exponent notation at three significant figures (`1.00e15`), which `parseNumber` reads back, rather than growing `1,000T`, `10,000T`, and on.

<!-- entry: fix -->
