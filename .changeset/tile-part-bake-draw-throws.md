---
'@weasel-js/core': patch
---

A tiled layer whose `draw` throws partway through baking a tile in parts starts that tile over, rather than later finishing it with an empty square.

<!-- entry: fix visual -->
