---
'@weasel-js/tiles': patch
---

A `TilePyramid` frame's `pending` counts a tile a bake's own code made stale or removed, and a prefetch the next frame will have room for, so a caller that schedules by it asks for the frame that finishes the work.

<!-- entry: fix -->
