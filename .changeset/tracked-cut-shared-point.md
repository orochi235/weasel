---
'@weasel-js/geom': patch
---

Cutting a subpath open at a point another subpath shares carries the cut subpath's own per-anchor values to both cut ends, not the other subpath's.

<!-- entry: fix -->
