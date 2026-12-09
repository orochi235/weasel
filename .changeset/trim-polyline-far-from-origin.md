---
'@weasel-js/geom': patch
---

`trimPolyline` keeps a short span just past a vertex on a polyline far from the origin, rather than snapping the cut onto the vertex and dropping the span.

<!-- entry: fix visual -->
