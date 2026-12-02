---
'@weasel-js/geom': patch
---

A path whose constraint solve moves nothing comes back as the same object.

`solvePathConstraints` and `constrainPathsEdit` used to rebuild it when a handle sat far from its anchor's magnitude.

<!-- entry: fix -->
