---
'@weasel-js/core': patch
'@weasel-js/editing': patch
---

When a behavior's `onStart` throws, the move, resize, rotate, clone, and lasso gestures cancel and settle the behaviors that already started, as insert did, before the error propagates. `runBehaviorStart` runs the starts this way.

<!-- entry: fix api -->
