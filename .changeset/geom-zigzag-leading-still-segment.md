---
'@weasel-js/geom': patch
---

`zigzagPath` pushes the points of a contour's leading segment that has no direction (a curve with every control on one point) off the contour's first normal, where they stayed on the outline and broke the alternation.

<!-- entry: fix -->
