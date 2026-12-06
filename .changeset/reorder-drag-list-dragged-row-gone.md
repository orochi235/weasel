---
'@weasel-js/ui': patch
---

`useReorderDragList` drops nothing when a dragged row leaves `items` before the drop; the drag still ends.

<!-- entry: fix behavior -->
