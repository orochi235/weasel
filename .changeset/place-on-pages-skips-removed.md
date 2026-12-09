---
'@weasel-js/core': patch
---

`placeOnPages` skips an id the scene no longer holds, as it skips one that is not a root, rather than throwing while measuring it.

<!-- entry: fix -->
