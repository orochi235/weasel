---
'@weasel-js/tiles': patch
---

Changing a `TilePyramid`'s `fadeMs` mid-fade carries the level crossfade and each tile's own fade on from where they stood, rather than jumping.

<!-- entry: fix visual -->
