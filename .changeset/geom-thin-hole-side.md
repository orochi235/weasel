---
'@weasel-js/geom': patch
---

Growing or shrinking a region tells a hole thinner than a ten-thousandth of its longest edge from the fill around it, so the hole shrinks as the region grows rather than growing with it.

<!-- entry: fix -->
