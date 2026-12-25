---
'@weasel-js/core': patch
---

A render worker client removes its listeners from the `Worker` when disposed, failed, or its setup throws

A `Worker` its owner keeps no longer holds the client and its scene.

<!-- entry: fix -->
