---
'@weasel-js/gestures': patch
---

`heldPointers` sees the release of a press on an element that has moved into another document, such as a same-origin iframe, rather than reporting the pointer held after it is up.

<!-- entry: fix -->
