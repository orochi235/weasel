---
'@weasel-js/core': patch
---

The `debug.pick` HUD picks in the canvas's own view for a point it reads before the canvas has mounted, not in the view of the last point it read.

<!-- entry: fix -->
