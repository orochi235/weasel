---
'@weasel-js/geom': patch
---

`offsetCornerTraces` reads an open subpath's corners as the closed outline an offset grows, whatever its open-fill rule, so offsetting an unfilled open outline keeps its corners editable.

<!-- entry: fix -->
