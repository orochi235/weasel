---
'@weasel-js/geom': patch
---

`solvePathConstraints` and `constrainPathsEdit` return a path the solve moved nothing on as the same object, where a handle far from its anchor's magnitude used to come back one rounding off as a new path.

<!-- entry: fix -->
