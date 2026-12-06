---
'@weasel-js/replay': patch
---

A recording on an element that does not capture the pointer keeps the release of a press that ends outside it, so hovering back over the element no longer records as part of the old drag.

<!-- entry: fix -->
