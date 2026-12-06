---
'@weasel-js/ui': patch
---

A `LayeredCurveEditor` held read-only with `readOnlyPresses` records no undo step for an edit a layer reports, so what was left to redo is still there once it is editable again.

<!-- entry: fix -->
