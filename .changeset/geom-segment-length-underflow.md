---
'@weasel-js/geom': patch
---

`segmentLength` measures a segment so small that its squared speed underflows to exactly zero, such as a line 1e-200 long, where it read 0.

<!-- entry: fix -->
