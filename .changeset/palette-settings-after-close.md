---
'@weasel-js/ui': patch
---

`CommandPalette` opens an entry's settings form once its host has closed the palette, so a host that closes it after a transition no longer shows both dialogs at once.

<!-- entry: fix -->
