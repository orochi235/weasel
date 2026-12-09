---
'@weasel-js/core': patch
---

Two `<CanvasView>`s that rebuild in the same commit each keep their id when other views wait on those ids, rather than one losing its id to its waiter.

<!-- entry: fix -->
