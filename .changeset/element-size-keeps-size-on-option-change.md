---
'@weasel-js/routing': patch
---

`useElementSize` keeps the size it holds when `beforePaint` or the ref object changes, rather than returning 0 × 0 until it measures again.

<!-- entry: fix -->
