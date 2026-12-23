---
'@weasel-js/geom': minor
---

`unsatisfiedPathConstraints` and `constraintFitsPaths` judge constraints on stored paths

`unsatisfiedPathConstraints(paths, constraints, opts?)` answers the indices that do not hold, with anchors numbered over
the paths one after another. Unlike `unsatisfiedConstraints`, which judges bare points, it allows for each path's float32
rounding and fails an `onPath` whose two anchors no segment joins. `constraintFitsPaths(paths, constraint)` answers only
whether the paths have the anchors and the segment a constraint names.

<!-- entry: api -->
