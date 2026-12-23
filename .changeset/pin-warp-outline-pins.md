---
"@weasel-js/geom": patch
"@weasel-js/path-tools": patch
---

A pin on a shape's outline holds the exact point it was placed on, even beside a corner or another pin

A saved pin warp with a pin within a quarter of the mesh spacing of an outline vertex is made differently now, so it opens as a plain path at the shape it was saved with.

<!-- entry: fix visual data -->
