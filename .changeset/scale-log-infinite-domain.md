---
'@weasel-js/scale': patch
---

`logScale` throws on a domain end that is not finite rather than placing every value at the start of the range.

<!-- entry: fix -->
