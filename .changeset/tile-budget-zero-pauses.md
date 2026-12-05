---
'@weasel-js/core': patch
---

A tile budget of `tiles: 0` or `ms: 0` pauses a canvas's tile bakes, where it baked one tile a frame anyway; what is held still draws, and a tile still wanted owes no frame while bakes are paused.

<!-- entry: fix -->
