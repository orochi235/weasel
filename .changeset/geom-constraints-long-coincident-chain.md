---
'@weasel-js/geom': patch
---

`solveConstraints` handles a chain of tens of thousands of `coincident` constraints without a stack overflow.

<!-- entry: fix -->
