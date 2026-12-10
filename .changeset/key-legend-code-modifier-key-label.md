---
'@weasel-js/gestures': patch
---

`keyLegendFromCode` takes a modifier code's label by its key name too: `labels: { Shift: 'Umschalt' }` now relabels `ShiftLeft`, as it does for `keyLegendFromKey('Shift')`.

<!-- entry: fix -->
