---
'@weasel-js/geom': patch
---

`PathBuilder.build` under `autoOrigin` picks the origin for the points it holds at each build, so building a partial path no longer fixes the origin for points added later.

<!-- entry: fix -->
