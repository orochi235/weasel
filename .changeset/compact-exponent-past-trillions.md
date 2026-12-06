---
'@weasel-js/quantity': patch
---

A `compact` readout past 999T writes three figures with an exponent (`1.00e15`) instead of growing `1,000T`. `parseNumber` reads it back, and `formatCompact` does the same.

<!-- entry: fix -->
