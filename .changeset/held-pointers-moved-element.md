---
'@weasel-js/gestures': patch
---

`heldPointers` sees a release on an element that moved into another document, such as a same-origin iframe. It no longer reports the pointer held after it is up.

<!-- entry: fix -->
