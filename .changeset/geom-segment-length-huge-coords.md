---
'@weasel-js/geom': patch
---

`segmentLength`, `segmentTAtLength`, and arc-length positions measure a curve with coordinates near the double range's limit, which read `Infinity` once its derivative overflowed.

<!-- entry: fix -->
