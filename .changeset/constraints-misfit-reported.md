---
'@weasel-js/geom': patch
---

Constraint edits keep a constraint naming an anchor its path lacks, and list it in `unsatisfied`.

`constrainPathEdit` and `constrainPathsEdit` used to drop it from the constraints they return.

<!-- entry: fix -->
