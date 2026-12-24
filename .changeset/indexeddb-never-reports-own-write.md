---
'@weasel-js/storage': patch
---

An IndexedDB subscription no longer reports its own adapter's write as another tab's when both wrote the same key.

<!-- entry: fix -->
