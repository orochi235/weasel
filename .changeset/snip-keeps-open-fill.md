---
'@weasel-js/geom': patch
---

`snipPathByPolyline` keeps the path's `openFill` on every piece it returns, so an open run cut from an `openFill: 'none'` path still draws no fill.

<!-- entry: fix -->
