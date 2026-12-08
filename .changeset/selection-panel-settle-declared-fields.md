---
'@weasel-js/ui-canvas': patch
---

A properties entry's `settle` now runs when `SelectionPanel` edits or resets a node's declared `clip` or `units` field, as it does for `pose` and `data` fields, in the same undo step.

<!-- entry: fix -->
