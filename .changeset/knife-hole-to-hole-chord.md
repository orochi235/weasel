---
'@weasel-js/geom': patch
---

`splitPathByPolyline` cuts a cap off a hole along a cut that leaves the hole and comes back to it, leaving the rest of the shape with the widened hole rather than filling it.

<!-- entry: fix -->
