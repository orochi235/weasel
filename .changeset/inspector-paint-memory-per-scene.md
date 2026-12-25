---
'@weasel-js/ui-canvas': patch
---

A selection panel handed a new scene starts its paint controls over, so switching a fill's kind never brings back a paint remembered from the previous scene's node of the same id.

<!-- entry: fix -->
