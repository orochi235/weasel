---
'@weasel-js/audio': patch
---

A sound load abandoned by `clear()` cancels its response body unread when a custom `fetchFn` ignored the abort, instead of reading the whole file into memory first.

<!-- entry: fix -->
