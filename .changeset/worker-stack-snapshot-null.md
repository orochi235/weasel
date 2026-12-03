---
'@weasel-js/core': patch
---

A `<SceneCanvas worker>` handle's `snapshot()` answers `null` when a worker gives no snapshot, instead of an image missing that worker's layers.

<!-- entry: fix -->
