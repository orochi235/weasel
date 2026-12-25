---
'@weasel-js/core': patch
---

A stopped render host ignores messages from a port that cannot remove its listener and sends nothing more, closing a snapshot that lands after the stop

<!-- entry: fix -->
