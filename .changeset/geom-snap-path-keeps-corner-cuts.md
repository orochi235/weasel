---
'@weasel-js/geom': patch
---

`pathAwayFromAnchors` ends each kept run where the original path's rounded or cut corner meets its edge, so the still part of a path with corners no longer gains straight stubs out to the raw corner points.

<!-- entry: fix -->
