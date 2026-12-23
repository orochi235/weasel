---
'@weasel-js/storage': patch
---

A record cache sends no write made from inside its own closing writes, and its `close` resolves false for one.

<!-- entry: fix -->
