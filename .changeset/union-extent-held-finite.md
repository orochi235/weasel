---
'@weasel-js/core': patch
---

`unionBounds`, `unionAabb`, and `axisAlignedBounds` hold an extent past the double range at `Number.MAX_VALUE` rather than `Infinity`.

<!-- entry: fix -->
