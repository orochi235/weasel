---
'@weasel-js/routing': patch
---

When the canvas that wrote the ambient selection unmounts, the selection goes to the canvas that published most recently, even when an older canvas holds the same selection the departing one did.

<!-- entry: fix -->
