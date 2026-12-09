---
'@weasel-js/geom': patch
---

`tessellate` leaves a subpath made of one bare move out of a nonzero fill, so its anchor's color no longer shows inside the shape.

<!-- entry: fix visual -->
