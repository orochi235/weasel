---
'@weasel-js/geom': patch
---

`puckerBloatPath` moves a dot, a subpath drawn by segments of no length such as `M0 0 L0 0`, as one anchor, where it pushed the dot's coincident handles away and drew a stroke. `roughenPath` gives a dot one offset and keeps it a dot, where it offset each of its samples separately and joined them into a zigzag.

<!-- entry: fix -->
