---
"@weasel-js/geom": patch
---

`trackShapeD` draws an arc or ellipse stretch turning more than 300 degrees as two arcs through its middle, so a nearly whole circle no longer vanishes from the path data.

<!-- entry: fix visual -->
