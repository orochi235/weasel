---
'@weasel-js/prefs-schema': patch
---

A list's or a map's item whose `enableIf` reads a field of one entry from the root (`rows.0.on`) keeps that field live in every entry `applyPrefConditions` marks, rather than disabling the switch that turns it back on. `prefStatusAt` still answers each entry exactly.

<!-- entry: fix -->
