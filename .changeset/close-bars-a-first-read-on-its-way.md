---
'@weasel-js/storage': patch
---

Closing a record cache keeps a first read still on its way from changing its records or resolving `whenRead`.

<!-- entry: fix -->
