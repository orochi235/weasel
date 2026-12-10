---
'@weasel-js/minimap': patch
---

`<MinimapCanvas>` refits when `layerVisibility` changes a key it cannot see by enumeration, as the canvas already hides that layer.

<!-- entry: fix -->
