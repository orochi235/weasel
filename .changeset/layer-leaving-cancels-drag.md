---
'@weasel-js/ui': patch
---

A layer that leaves a `LayeredCurveEditor` mid-drag cancels its drag at once, calling its `onCancel` and freeing the editor's keys.

<!-- entry: fix -->
