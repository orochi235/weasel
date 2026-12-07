---
'@weasel-js/routing': patch
---

A drag handle that cancels the dispatcher and opens a fresh drag on the same pointer from its `onMove`, then returns `'pass'`, no longer has its pass cancel the fresh drag.

<!-- entry: fix -->
