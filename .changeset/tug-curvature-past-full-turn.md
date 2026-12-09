---
'@weasel-js/geom': patch
---

`lengthToward` in curvature mode answers a length within the arc's one full turn, so a curved Tug dragged past a full turn and on brings the end back around rather than leaving it stuck at the turn.

<!-- entry: fix -->
