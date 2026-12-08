---
'@weasel-js/quantity': patch
---

`parseNumber` converts through a unit whose factor is so small its reciprocal overflows, rather than reading every amount in it as 0.

<!-- entry: fix -->
