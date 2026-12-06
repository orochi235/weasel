---
'@weasel-js/geom': patch
---

`constraintApplies`, `unsatisfiedConstraints`, and `solveConstraints` report a constraint naming an empty slot of the point array as one that cannot apply, rather than throwing.

<!-- entry: fix -->
