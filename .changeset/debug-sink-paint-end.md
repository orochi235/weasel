---
'@weasel-js/core': minor
---

`CanvasDebugSink` takes an optional `endFrame()` to close a paint, and `DebugSnapshot` carries the stamps of recent paints as `paints`

A host that composes its own stack can bracket each paint with `beginFrame()` and `endFrame()` so records made between paints are held for the next one, and the overlay layer reads its repaint rate from `snapshot().paints` when the snapshot has them.

<!-- entry: api -->
