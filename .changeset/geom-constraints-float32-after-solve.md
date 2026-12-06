---
'@weasel-js/geom': minor
---

A constraint between pinned anchors far from the origin no longer reads as broken after `constrainPathsEdit`. The solve's result now gets the float32 allowance the check before it had.

`solveConstraints` takes a `float32` option to judge its result that way.

<!-- entry: fix api -->
