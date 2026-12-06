---
'@weasel-js/geom': patch
---

`findPathSnaps` picks a stroke's nearest point by the query's scaled distance, so a stroke inside the radius is found under unequal scales.

<!-- entry: fix -->
