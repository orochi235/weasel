---
'@weasel-js/ui': patch
---

Escape during a `ResizeHandle` drag puts the pane back at its starting size clamped to the current `min` and `max`, so a bound changed mid-drag holds.

<!-- entry: fix -->
