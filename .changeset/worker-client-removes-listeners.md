---
'@weasel-js/core': patch
---

A render worker client takes its listeners off the `Worker` when it is disposed, fails, or its setup throws, so a `Worker` its owner keeps no longer holds the client and its scene

<!-- entry: fix -->
