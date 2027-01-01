---
"@weasel-js/core": patch
---

Outside camera writes preserve the resting position of an additive animation on a clamped axis.

A custom view channel that clamps a camera animation can pass the accepted view to `stopIfExternal` while handling the write.

<!-- entry: api fix visual -->
