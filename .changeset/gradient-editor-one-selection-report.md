---
'@weasel-js/ui': patch
---

`GradientEditor` calls `onSelectionChange` once, not twice, when adding or removing a stop moves the selection.

<!-- entry: fix -->
