---
'@weasel-js/paint-kinds': patch
---

A paint-kind loader disposer called after `_resetPaintKindsForTests` leaves the loaders the reset declared alone, so a lookup of the mesh gradient still loads it.

<!-- entry: fix -->
