---
'@weasel-js/core': minor
---

A click, hover, marquee, or lasso in a view with its own `layerOrder` ranks nodes in the order that view paints them.

`PickView`, `PickingView`, `ViewApi`, `PickSource`, and `ScenePickSourceOptions` take an optional `layerRanks`, a function answering each layer's place, higher being nearer the top, or `null` for the document's order. `useSelectTool` takes the same option.

<!-- entry: fix api behavior -->
