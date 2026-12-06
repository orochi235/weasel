---
'@weasel-js/geom': patch
---

`findPathSnaps` picks a stroke's nearest point by the query's scaled distance, so under unequal axis scales a stroke inside the radius is found.

<!-- entry: fix -->
