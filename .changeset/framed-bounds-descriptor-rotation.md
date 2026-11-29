---
'@weasel-js/core': patch
---

`framedBounds` and `visualBoundsViaDescriptor` turn a box by the descriptor's `getRotation`, not a `rotation` field on its `getBounds`.

<!-- entry: fix -->
