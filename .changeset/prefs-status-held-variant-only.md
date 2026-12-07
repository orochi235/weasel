---
'@weasel-js/prefs-schema': patch
---

`prefStatusAt` answers a union field that only a variant the value does not hold declares by the union's own status, as `applyPrefConditions` does, rather than by that variant's conditions.

<!-- entry: fix -->
