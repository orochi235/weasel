---
'@weasel-js/gestures': patch
---

`collapseShiftPairs` folds two key routes that differ only in Shift even when one writes an optional modifier in the key route (`keyDown(a?alt)`) and the other in the mod slot (`keyDown(a) ?alt +shift`).

<!-- entry: fix -->
