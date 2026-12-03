---
'@weasel-js/stroke': minor
'@weasel-js/renderer': patch
---

The `dot`, `circle` and crow's-foot zero heads stay round at any size, flattened to the stroke's flatten tolerance.

A marker's `path` receives that tolerance as `MarkerCtx.tolerance`, and `markerShape` takes it as an optional fourth argument.

<!-- entry: fix visual api -->
