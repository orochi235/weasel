---
'@weasel-js/core': patch
---

A drag canceled from its `onGestureStart` no longer calls `onStart`, which used to throw on reading `ctx.scratch`.

<!-- entry: fix -->
