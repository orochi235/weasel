---
'@weasel-js/storage': major
---

A record cache's `flush` and `close` resolve false once `stopWriting` has dropped a write that never reached storage.

<!-- entry: fix -->
