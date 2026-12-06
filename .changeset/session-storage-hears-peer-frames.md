---
'@weasel-js/storage': patch
---

`sessionStorageAdapter` hears writes from same-origin frames in the same tab, so a record cache over it in a page and its iframe stays in step.

<!-- entry: fix -->
