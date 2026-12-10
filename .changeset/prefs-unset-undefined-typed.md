---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A typed prefs store includes `undefined` in the value of an enum defaulting to `undefined` and of a leaf opting into `auto` with no `auto.value`, both of which read `undefined` unset.

<!-- entry: fix -->
