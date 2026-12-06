---
'@weasel-js/quantity': patch
---

The `parseNumber` reference says it reads finite decimals only. `0x10`, `0b11`, `Infinity`, and `1e400`, which `parseSignedNumber` accepts, are NaN to it.

<!-- entry: fix -->
