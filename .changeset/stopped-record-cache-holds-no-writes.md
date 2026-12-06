---
'@weasel-js/storage': patch
---

A record cache whose writing has stopped for good holds no later write, so a read-only lab's memory stops growing.

Its `flush` and `close` resolve false once such a write was made.

<!-- entry: fix -->
