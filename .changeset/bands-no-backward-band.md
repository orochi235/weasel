---
'@weasel-js/quantity': patch
---

`scaleEdges` never gives a band a negative length: a collapsed band at the moved end stays collapsed.

<!-- entry: fix -->
