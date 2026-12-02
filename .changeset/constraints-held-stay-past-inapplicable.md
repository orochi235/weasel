---
'@weasel-js/geom': patch
---

A constraint that cannot apply no longer makes a solve nudge the anchors and handles an edit held.

This covers `solveConstraints`, `constrainPathEdit` and `constrainPathsEdit`, for example with a `tangent` on an anchor that lost a handle.

<!-- entry: fix -->
