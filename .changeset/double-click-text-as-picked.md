---
'@weasel-js/text-tools': patch
'@weasel-js/core': minor
---

A double-click opens the text a pick finds under it: on its lines, past its box too, and only inside its containers' clips.

Blank space in a text's box lets the double-click through to what is below. A `pickable: false` label still opens from anywhere in its box where no other text's lines are. `PickQuery.includeUnpickable` asks a pick walk about such nodes, and `scenePointQuery` is the canvas's own point query.

<!-- entry: fix behavior api -->
