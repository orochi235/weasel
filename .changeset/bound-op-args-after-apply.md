---
'@weasel-js/core': patch
---

An external op passed to `scene.applyBatch` that settles its `args` or `label` as it applies is saved with what it settled on, so its entry replays after a reload.

<!-- entry: fix data -->
