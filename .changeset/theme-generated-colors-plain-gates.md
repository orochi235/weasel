---
'@weasel-js/theme': minor
---

`colorAt` throws on a generated color list's gate it does not know or one that varies by an axis, rather than silently dropping it.

`GeneratedColors.generate.gates` is now typed `ColorGates`, a new export: the generator's constraints other than `count` and `anchors`, each a plain number or string. A list that wrote `{ by: 'mode', … }` there never had it applied; pick the value for the mode before building the list.

<!-- entry: fix api -->
