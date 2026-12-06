---
'@weasel-js/ui': patch
---

`CommandPalette` opens an entry's settings form once its host has closed the palette. A host that closes it late no longer shows both dialogs at once.

<!-- entry: fix -->
