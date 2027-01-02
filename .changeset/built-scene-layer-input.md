---
"@weasel-js/core": major
---

The low-level canvas takes its built scene passes separately from its custom layer map.

Move a built `CanvasLayers.scene` value to the canvas's `sceneLayers` prop. Custom keys in `CanvasLayers` take individual layer entries. The `SceneCanvas` layer configuration stays the same.

<!-- entry: rank=10 fix breaking -->
