---
'@weasel-js/core': patch
---

`scene.loadState` refuses a snapshot whose `systemLayers` is not an array with a `SnapshotShapeError`, as `loadScene` does, rather than a `TypeError`

<!-- entry: fix -->
