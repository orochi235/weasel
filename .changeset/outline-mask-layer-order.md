---
'@weasel-js/core': minor
'@weasel-js/editing': patch
---

`outline.mask` covers a selection outline with what the drawing view paints over it when `layerOrder` reorders the scene's layers.

`ChromeState` gains an optional `layerRank(layerId)`: where a scene layer comes in the view's own paint order.

<!-- entry: fix visual api -->
