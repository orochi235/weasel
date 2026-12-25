---
"@weasel-js/core": patch
---

Replacing `viewBounds` without resizing the canvas holds the view inside the new bounds at once, and a `<CanvasView>` whose camera is a function is told the clamped view through `onViewChange` when its frame resizes out of its bounds.

<!-- entry: fix -->
