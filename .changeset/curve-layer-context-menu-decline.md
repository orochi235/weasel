---
"@weasel-js/ui": minor
---

A curve layer's `onContextMenu` can return `false` to pass a pointer menu to the layer beneath, and a function layer does so on its curve, so right-clicking a lower layer's anchor under an upper curve deletes it.

`CurveLayer.onContextMenu` now returns `boolean | void`; a layer that returns nothing keeps the menu as before.

<!-- entry: fix api -->
