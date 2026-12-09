---
'@weasel-js/geom': patch
---

`measurePath`'s `nearest` finds the nearest station on the curve itself, so a point lying on a curved path answers at distance zero whatever the `flattenTolerance`.

<!-- entry: fix -->
