---
'@weasel-js/animator': patch
---

A target table kept in a `Float32Array` shows a row that several animations move at once as their sum rounded once, matching what the row's target reads, rather than rounding after each.

<!-- entry: fix -->
