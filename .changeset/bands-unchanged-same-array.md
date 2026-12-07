---
'@weasel-js/quantity': patch
---

`normalizeBands` and `withSeams` return the band list they were given when nothing changes, so an `===` check skips the callback.

<!-- entry: fix -->
