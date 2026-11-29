---
'@weasel-js/prefs-editor': patch
---

`PrefConditionEditor`'s `exclude` leaves out every field of the entry when a path ends at the entry, as `phases.*`.

<!-- entry: fix -->
