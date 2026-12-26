---
'@weasel-js/geom': patch
---

`withAnchorPoints` documents that a handle left out beside a kept one is stored on its anchor and reads back as a handle of no length

A stored cubic always has two controls, so only removing both of a segment's handles turns it into a line.

<!-- entry: fix -->
