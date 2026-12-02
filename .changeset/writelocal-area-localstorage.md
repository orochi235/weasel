---
'@weasel-js/storage': patch
---

`localStorageAdapter` subscribers hear a key written by `writeLocal(key, value, localStorage)` go when another tab clears storage.

<!-- entry: fix -->
