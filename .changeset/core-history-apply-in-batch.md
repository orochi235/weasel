---
'@weasel-js/core': patch
---

`scene.history.apply` and `applyOps` called inside `scene.batch` are part of the batch. They are one undo step with the rest of it, and are taken back when it throws. A scene journal's `applyOps` does the same.

<!-- entry: fix -->
