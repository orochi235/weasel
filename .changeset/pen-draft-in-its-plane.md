---
"@weasel-js/path-tools": major
---

The pen places every anchor where it was clicked on a parallax layer, however the camera pans or zooms between pickup, clicks, and handle drags.

A draft is now held in the stored world of the layer it lands on: a continued node's, or the one the `insert` dep's `layer()` names, which is where `InsertDep` takes a new path's geometry. The preview draws it through that plane's view.

`PenScratch` gains a required `plane: PenPlane | null` (exported) naming that world, and `PenContinuation.plane`, the camera map frozen at pickup, is gone, as is the camera-to-plane mapping of `PenContinuation.original`, which is now the node's path as stored. Code that builds a `PenScratch` by hand adds `plane: null`.

<!-- entry: breaking fix api -->
