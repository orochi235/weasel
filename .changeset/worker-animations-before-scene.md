---
'@weasel-js/core': patch
---

A worker-rendered canvas plays animator calls made before the worker has loaded its scene, once it has, instead of dropping them.

<!-- entry: fix -->
