---
'@weasel-js/ui': patch
---

A curve layer that leaves a `LayeredCurveEditor` mid-drag cancels its drag at once, restoring its preview and calling its `onCancel`, so the editor takes keys and presses again without waiting for the pointer to move.

<!-- entry: fix -->
