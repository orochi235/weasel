---
'@weasel-js/storage': patch
---

`cloneEqual` and `cloneEqualNow` compare an object's enumerable keys in order, so a record whose keys were reordered reads as changed.

<!-- entry: fix behavior -->
