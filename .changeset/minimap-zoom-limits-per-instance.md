---
'@weasel-js/minimap': minor
---

Two minimap contributions on one surface each zoom the main view within their own `zoom` limits.

`minimap.zoom` and `minimap.touchZoom` now read a `clamp` param from their binding, over the limits the action was made with; the new `MinimapTouchZoomParams` type names it.

<!-- entry: fix api -->
