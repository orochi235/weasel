---
'@weasel-js/geom': patch
---

`pathFromD` ends a path at a coordinate past the double range, such as `1e400`, as SVG does, rather than dropping it and reading the numbers after it one slot early.

<!-- entry: fix -->
