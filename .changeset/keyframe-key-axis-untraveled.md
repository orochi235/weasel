---
"@weasel-js/ui": patch
---

A keyframe key keeps its time while it is dragged only vertically, and its value while dragged only sideways, so dropping it where it was pressed leaves it untouched even near a snap time or outside `xClamp`.

<!-- entry: fix behavior -->
