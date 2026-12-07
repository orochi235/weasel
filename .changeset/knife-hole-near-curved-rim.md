---
'@weasel-js/geom': patch
---

`splitPathByPolyline` keeps a hole that sits close to a curved edge in the piece holding it, rather than filling it.

<!-- entry: fix -->
