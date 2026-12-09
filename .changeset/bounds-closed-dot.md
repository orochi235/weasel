---
'@weasel-js/geom': patch
---

Bounds count a subpath that is only a move and a close, such as `M5 5 Z`, at its point, where it strokes a dot.

<!-- entry: fix -->
