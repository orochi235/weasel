---
'@weasel-js/geom': patch
---

`solveConstraints` reports a conflict when it could satisfy constraints only by collapsing a segment that started longer than `CONSTRAINT_TOLERANCE`, however short.

<!-- entry: fix -->
