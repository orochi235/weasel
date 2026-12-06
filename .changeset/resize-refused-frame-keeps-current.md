---
'@weasel-js/editing': patch
---

A resize frame refused for nonfinite poses no longer changes the box the constraints read as `ctx.current`, so the commit's `onEnd` sees the last box the drag showed.

<!-- entry: fix -->
