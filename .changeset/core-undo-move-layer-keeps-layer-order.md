---
'@weasel-js/core': patch
---

Undoing or redoing `moveLayer` is skipped when it would put a child on a layer below its parent's, as `moveLayer` itself refuses.

<!-- entry: fix -->
