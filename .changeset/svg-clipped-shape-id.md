---
'@weasel-js/svg': patch
---

A clipped shape keeps its own `id` inside its clip group, so a SMIL animation of its geometry or color moves the shape, not the clip.

<!-- entry: fix -->
