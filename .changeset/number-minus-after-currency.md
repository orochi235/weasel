---
'@weasel-js/quantity': patch
---

`numberPart` and `formatNumber` write the real minus sign after a currency symbol too, as in `nl-NL`'s `€ −12,00`.

<!-- entry: fix -->
