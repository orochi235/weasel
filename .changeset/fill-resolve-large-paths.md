---
"@weasel-js/geom": patch
---

Filling a large compound path whose outlines touch or repeat is far faster: 10,000 regions of which two share an edge resolve in about 1 s rather than 8.5 s.

<!-- entry: rank=8 perf -->
