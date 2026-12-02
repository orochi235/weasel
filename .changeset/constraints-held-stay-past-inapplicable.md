---
'@weasel-js/geom': patch
---

A constraint that cannot apply, such as a `tangent` on an anchor that lost a handle, no longer makes `solveConstraints` and `constrainPathEdit` nudge the anchors and handles an edit held.

<!-- entry: fix -->
