---
'@weasel-js/ui': patch
---

Switching a `TokenPanel` scale to factors keeps each step it has, rather than rounding a factor so fine it regenerates a nonzero step as zero, or as an amount the field shows differently.

<!-- entry: fix -->
