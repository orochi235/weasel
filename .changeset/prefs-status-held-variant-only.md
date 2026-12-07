---
'@weasel-js/prefs-schema': patch
---

`prefStatusAt` reads a union field only from the variants the value holds. A field only another variant declares answers by the union's own status, as `applyPrefConditions` has it.

<!-- entry: fix -->
