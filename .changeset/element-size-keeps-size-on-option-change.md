---
'@weasel-js/routing': patch
---

`useElementSize` keeps its size when `beforePaint` or the ref object changes, rather than returning 0 × 0 until it measures again.

<!-- entry: fix -->
