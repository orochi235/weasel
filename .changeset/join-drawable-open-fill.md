---
"@weasel-js/geom": patch
---

Joining paths takes the open fill rule from contours with drawing commands, so a lone move cannot override a drawable contour.

<!-- entry: rank=20 fix -->
