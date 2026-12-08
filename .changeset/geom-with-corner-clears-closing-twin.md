---
'@weasel-js/geom': patch
---

`withCorner` on a closed contour's first anchor clears the spec at its straight closing line's end, so the spec written is the one drawn.

<!-- entry: fix -->
