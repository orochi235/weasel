---
'@weasel-js/geom': patch
---

`solveConstraints` and `conflictingConstraints` satisfy a `horizontal` or `vertical` constraint on an edge lying exactly along the other axis, and a `perpendicular` one on exactly parallel edges, by turning the edge at its length rather than reporting a conflict.

<!-- entry: fix -->
