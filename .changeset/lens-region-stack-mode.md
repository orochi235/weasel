---
"@weasel-js/labkit": major
---

LensRegion accepts mode only when it uses the enclosing CanvasStack as its source.

Remove mode from declarations that pass render, sceneView, or source. The implicit stack source still accepts both pixel and vector modes.

<!-- entry: breaking fix -->
