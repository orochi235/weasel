---
'@weasel-js/minimap': patch
---

`computeFitView` gives each call on an empty scene a view of its own, so adjusting one no longer moves every later empty fit, and `FALLBACK_FIT_VIEW` is frozen.

<!-- entry: fix -->
