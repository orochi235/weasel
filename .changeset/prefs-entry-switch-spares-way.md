---
'@weasel-js/prefs-schema': patch
---

A disabled group or leaf whose `enableIf` reads a field inside a list's or a map's entry (`rows.0.on`) keeps only the way to that field enabled; the entry's other fields, and the other entries, stay disabled.

<!-- entry: fix -->
