---
'@weasel-js/geom': patch
---

`solveConstraints` opens a segment that starts with no length to a `length` or `equalLength` constraint even when a `vertical` or `horizontal` constraint holds its direction.

<!-- entry: fix -->
