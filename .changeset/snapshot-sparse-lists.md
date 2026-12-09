---
'@weasel-js/core': patch
---

`loadScene` refuses a snapshot whose layer, node, `dependsOn`, or `lod` list has a hole with a `SnapshotShapeError` naming the entry, rather than a `TypeError` partway through building the scene.

<!-- entry: fix -->
