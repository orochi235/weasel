---
'@weasel-js/paint-kinds': patch
---

`withPaintKind` converts a mesh gradient with no `patches`, or a gradient with no `stops`, as if the list were empty, instead of throwing.

<!-- entry: fix -->
