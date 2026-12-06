---
'@weasel-js/svg': patch
---

A clipped shape keeps its own `id` inside the group `parseSvg` makes for its clip, so a SMIL animation of its geometry or color moves the shape rather than the clip.

<!-- entry: fix -->
