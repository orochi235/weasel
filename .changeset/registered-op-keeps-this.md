---
'@weasel-js/core': patch
---

A registered op whose `apply` or `revert` uses `this` works when recorded on its own, undone, and redone, as it does inside a batch

<!-- entry: fix -->
