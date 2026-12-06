---
'@weasel-js/geom': patch
---

A constraint naming an empty slot of the point array is reported as not applying, rather than throwing. This holds for `constraintApplies`, `unsatisfiedConstraints`, and `solveConstraints`.

<!-- entry: fix -->
