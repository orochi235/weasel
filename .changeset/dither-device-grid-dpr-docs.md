---
'@weasel-js/dither': patch
---

The `deviceGrid` docs give a node's draw the device ratio as `ctx.pixelScale` over the larger absolute view scale, which holds for a flipped or unevenly scaled view.

<!-- entry: fix -->
