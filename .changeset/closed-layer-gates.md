---
"@weasel-js/core": major
---

Closing a render-layer gate removes its painting and input pass.

Call `drawOneLayer` to respect visibility in a standalone draw. When calling a layer's hit test directly, check `isLayerPainted` first. The layer's callbacks expose the underlying methods, and the new `visible` predicate declares the gate.

<!-- entry: fix visual api breaking -->
