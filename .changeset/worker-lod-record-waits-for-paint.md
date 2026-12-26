---
'@weasel-js/core': patch
---

A worker canvas reports no level-of-detail record until a frame has painted, so a first frame that failed no longer reads as every node drawn in full.

<!-- entry: fix -->
