---
'@weasel-js/geom': patch
---

`zigzagPath` counts a repeated anchor as a point of its own.

Each copy goes to alternate sides, so the points after it keep alternating as the anchors run.

<!-- entry: fix visual -->
