---
'@weasel-js/core': minor
'@weasel-js/editing': patch
---

When a behavior's `onStart` throws, the gesture cancels and settles the behaviors that already started. This holds for move, resize, rotate, clone, lasso, and insert, before the error propagates; `runBehaviorStart` runs starts this way.

<!-- entry: fix api -->
