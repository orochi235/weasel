---
'@weasel-js/storage': patch
---

A closed record cache holds no write made after it closed, so a cache kept in use after `close` stops growing.

Its `flush` and `close` resolve false once such a write was made.

<!-- entry: fix -->
