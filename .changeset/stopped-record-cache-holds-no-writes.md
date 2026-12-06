---
'@weasel-js/storage': patch
---

A record cache whose writing has stopped for good holds no write made after, so a read-only lab's memory no longer grows with every edit; its `flush` and `close` resolve false once such a write was made.

<!-- entry: fix -->
