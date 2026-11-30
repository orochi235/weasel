---
'@weasel-js/core': patch
---

A `<SceneCanvas>` with tiled layers keeps its tiles' index of the scene when `alphaFor`, a paint override or the level of detail changes, rather than boxing every node again.

<!-- entry: perf -->
