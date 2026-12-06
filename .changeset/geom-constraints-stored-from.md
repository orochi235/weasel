---
'@weasel-js/geom': minor
---

`constrainPathsEdit` leaves a constraint broken before the edit out of the solve on a path stored far from 0. Its float32 allowance now comes from the offsets the path stores from its `origin`.

`unsatisfiedConstraints` and `solveConstraints` take a `storedFrom` option, each anchor's path origin, to judge that way.

<!-- entry: fix api -->
