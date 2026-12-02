---
'@weasel-js/core': patch
---

A streamed scene loads and drops cells under a lock instead of throwing from `update` and keeping their nodes.

<!-- entry: fix -->
