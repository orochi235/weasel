---
'@weasel-js/core': patch
---

A worker-rendered canvas keeps painting when a node's data or an extra command holds a value a worker cannot receive, such as a function: that value is left out of what the worker gets, with a warning naming it once.

<!-- entry: fix -->
