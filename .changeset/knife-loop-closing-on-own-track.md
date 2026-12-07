---
'@weasel-js/geom': patch
---

`splitPathByPolyline` cuts out a loop the cut closes by coming back to one of its own points or landing on its own earlier track, as it did for a loop closed by a crossing.

<!-- entry: fix -->
