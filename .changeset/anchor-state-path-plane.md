---
"@weasel-js/core": patch
---

Path-edit affordances follow the drawn outline on parallax layers.

Return plane-local paths from `AnchorState.getPose` and `getOutline` when supplying `planeOf`. Remove `getEditablePath` from anchor state and return that same path from `getPose`.

<!-- entry: breaking api -->
