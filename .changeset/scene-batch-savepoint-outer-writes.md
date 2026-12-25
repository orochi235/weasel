---
"@weasel-js/core": patch
---

A failed `applyBatch` caught inside `scene.batch` takes back everything it wrote outside the scene, including writes from an `applyBatch` or `recordEntry` nested inside it, instead of leaving them changed with no undo entry.

<!-- entry: fix -->
