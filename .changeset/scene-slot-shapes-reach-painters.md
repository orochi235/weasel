---
'@weasel-js/core': patch
---

A scene slot's `shapes` reach `drawOne` on its paint ctx, so a bare `buildSceneLayer` paints each node with the painter its own registry names.

<!-- entry: fix visual -->
