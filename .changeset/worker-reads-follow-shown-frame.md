---
'@weasel-js/core': patch
---

A worker canvas's id reads, color samples, and snapshots answer nothing while its context is lost, and after a resize or a restore until the next frame paints.

<!-- entry: fix -->
