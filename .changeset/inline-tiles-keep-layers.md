---
'@weasel-js/core': patch
---

An inline `<SceneCanvas tiles>` literal no longer rebuilds the scene layers on every render, so tiled layers keep the tiles they have baked.

<!-- entry: fix perf -->
