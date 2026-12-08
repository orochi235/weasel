---
'@weasel-js/prefs-schema': patch
---

`prefDisplayBounds` reads a decreasing unit's direction from a step inward of a lone bound when the leaf has no default, so a clearable leaf with only `min: 2` under `1 / x` shows a maximum of 0.5 and its endless end on the right side.

<!-- entry: fix -->
