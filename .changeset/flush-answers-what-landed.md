---
'@weasel-js/storage': patch
---

A record cache's `flush` resolves true exactly when every write it covers, or a newer one to the same record, has landed.

<!-- entry: fix -->
