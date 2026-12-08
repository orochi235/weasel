---
'@weasel-js/quantity': patch
---

`parseNumber` reads a compound amount whose term ends its number in a decimal point, such as `5.ft 3in`, as it reads `5.ft` alone.

<!-- entry: fix -->
