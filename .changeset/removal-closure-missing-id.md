---
'@weasel-js/core': patch
---

`scene.removalClosure` gives back an id not in the scene on its own, even when a node already names it in `dependsOn`

Deleting such an id no longer takes the nodes that name it.

<!-- entry: fix -->
