---
'@weasel-js/stroke': minor
'@weasel-js/renderer': patch
'@weasel-js/core': patch
---

`markerReach` measures each head at the size it is drawn, and takes the view's scale for `{ px }` heads, so culling and grab reach cover a head whose geometry does not grow with its size.

`markerReach(stroke, scale?)` gains an optional `scale`, screen pixels per world unit, defaulting to 1.

<!-- entry: fix api -->
