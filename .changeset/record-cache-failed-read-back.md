---
'@weasel-js/storage': patch
---

A record cache opened with `retryMs: false` keeps nothing in memory for a record whose read-back failed.

<!-- entry: fix -->
