---
'@weasel-js/labkit': minor
---

The pixel grid and Difference over a `<CanvasStack>` follow every repaint of its layers, not only a timed layer's tick.

`CanvasStackSurface` carries `paints`, a subscription to each frame the stack painted a layer in.

<!-- entry: fix api -->
