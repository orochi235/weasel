---
'@weasel-js/core': patch
---

`scene.history.apply` and `applyOps`, and a scene journal's `applyOps`, called inside `scene.batch` are part of the batch: one undo step with the rest of it, taken back when it throws.

<!-- entry: fix -->
