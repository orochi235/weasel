---
'@weasel-js/prefs-schema': patch
---

A switch an item's `enableIf` reads in one entry from the root (`rows.0.on`) stays live. `applyPrefConditions` spares it in every entry it marks, and `prefStatusAt` still answers each entry exactly.

<!-- entry: fix -->
