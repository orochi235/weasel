---
'@weasel-js/core': patch
---

`scene.changesSince` visits each node of a long chain of dependents once, rather than once for every node ahead of it in the chain.

<!-- entry: perf -->
