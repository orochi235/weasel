---
'@weasel-js/geom': patch
---

`solveConstraints` handles a chain of tens of thousands of `coincident` constraints without overflowing the stack.

<!-- entry: fix -->
