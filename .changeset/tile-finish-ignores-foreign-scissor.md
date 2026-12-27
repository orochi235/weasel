---
"@weasel-js/renderer": patch
---

A tile bake finished on a WebGL context shared with other code keeps the whole tile, even when that code left a scissor on.

<!-- entry: fix visual -->
