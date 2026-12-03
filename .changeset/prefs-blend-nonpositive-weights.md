---
'@weasel-js/prefs': patch
---

`blendPref` counts a negative or NaN weight as weighing nothing, where members none of which weighed anything positive threw or blended to `-Infinity`.

<!-- entry: fix -->
