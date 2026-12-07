---
'@weasel-js/routing': patch
---

`beginUiOngoing` returns `null` without starting when committing the action's prior UI handle cancels every gesture, rather than leaving a new handle in flight after the cancel.

<!-- entry: fix -->
