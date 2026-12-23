---
'@weasel-js/routing': patch
---

`useElementSize` reads 0 × 0 when its element is removed in the same render that changes its options.

<!-- entry: fix -->
