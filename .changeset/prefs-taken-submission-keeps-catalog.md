---
'@weasel-js/prefs': patch
---

Taking a `PrefSchemaEditor` submission leaves the action catalog as the reader last sorted it, rather than handing an older order back through `onActionCatalogChange`.

<!-- entry: fix -->
