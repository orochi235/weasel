---
'@weasel-js/renderer': patch
---

A restored WebGL context is rebuilt in full even when a paint kind's release throws, then the error is rethrown.

<!-- entry: fix -->
