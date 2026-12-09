---
'@weasel-js/geom': patch
---

`mergeRegion` cuts a long edge where another edge crosses it close to its end, so the merged outline keeps a small shape crossing near the corner of a much larger one.

<!-- entry: fix -->
