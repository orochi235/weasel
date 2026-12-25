---
'@weasel-js/core': minor
---

`RecordedViewport` carries the canvas's `size` when the gesture started, which `CanvasDebugSink.beginFrame(size)` supplies

A host that composes its own stack passes its canvas size to `beginFrame` at each paint; a record made with none falls back to the size the overlay is drawn at.

<!-- entry: api -->
