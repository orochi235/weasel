---
'@weasel-js/geom': patch
---

`constrainPathEdit` and `constrainPathsEdit` keep a constraint naming an anchor its path does not have, unchanged and listed in `unsatisfied`, instead of dropping it from the constraints they return.

<!-- entry: fix -->
