---
'@weasel-js/core': patch
---

A stopped render host ignores a port that cannot remove its listener, and closes a snapshot that lands after the stop

It sends nothing more after the stop.

<!-- entry: fix -->
