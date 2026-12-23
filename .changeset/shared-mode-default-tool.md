---
'@weasel-js/routing': patch
---

Canvases sharing an active tool return to the tool active before a mode with a default tool, once the mode is left

A canvas that unmounts in such a mode restores that tool too, unless another canvas sharing it is still there.

<!-- entry: fix behavior -->
