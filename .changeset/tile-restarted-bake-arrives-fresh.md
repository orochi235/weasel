---
'@weasel-js/core': patch
'@weasel-js/tiles': patch
---

A tile whose part-baked bake an edit throws away arrives fresh once its restarted bake finishes, rather than marked stale by the edit it already holds and baked a second time. `TilePyramid.restartBake(key)` tells a pyramid that a bake it is waiting on started over.

<!-- entry: fix -->
