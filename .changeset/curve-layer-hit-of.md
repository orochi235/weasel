---
'@weasel-js/ui': minor
---

A keyboard context menu in a curve editor acts on the focused mark where marks overlap, and a `CurveLayer` can answer the hit for one of its own elements with `hitOf`

`CurveLayer.hitOf(state, el, ctx)` is optional: given, a keyboard menu offers `onContextMenu` the hit it answers for the focused element; without it, the menu hit-tests the focused mark's middle as before. The function and keyframe layers answer it.

<!-- entry: fix api -->
