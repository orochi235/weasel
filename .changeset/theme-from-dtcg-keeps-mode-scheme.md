---
'@weasel-js/theme': patch
---

A theme loaded by `fromDtcg` keeps the base theme's `color-scheme` for each mode the base declares and the document's axes extension leaves out, so `applyTheme` still sets `color-scheme` for its light and dark modes.

<!-- entry: fix -->
