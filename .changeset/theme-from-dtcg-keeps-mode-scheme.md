---
'@weasel-js/theme': patch
---

A theme loaded by `fromDtcg` keeps the base theme's `color-scheme` for each mode its axes extension leaves out. `applyTheme` then still sets `color-scheme` for its light and dark modes.

<!-- entry: fix -->
