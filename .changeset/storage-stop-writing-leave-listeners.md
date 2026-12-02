---
'@weasel-js/storage': patch
---

A record cache that stops writing removes its `pagehide` and `visibilitychange` listeners, so a stopped cache dropped without `close()` can be collected.

<!-- entry: fix -->
