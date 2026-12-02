---
'@weasel-js/geom': patch
---

`solveConstraints` solves constraint groups of very different sizes that each hold alone, so it agrees with `conflictingConstraints`.

A group the joint solve leaves failing now solves again on its own; `maxIterations` applies to that second solve as well.

<!-- entry: fix -->
