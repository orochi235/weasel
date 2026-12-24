---
"@weasel-js/core": patch
---

`sceneToAdapter`'s `getLayers` reports each layer's `locked`, so a pick over the adapter passes over nodes on a locked layer.

<!-- entry: fix api -->
