---
'@weasel-js/prefs': patch
---

`runPrefsMigrations` returns true whenever it writes a migrated record, so `watchPrefsVersion` flushes a value a migration left at an auto-marked path.

<!-- entry: fix -->
