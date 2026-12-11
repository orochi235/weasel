---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

The value type of a union preference nests a dotted field key as it is stored: a `'nib.angle'` field reads as `nib.angle`, not as a property named `'nib.angle'`.

<!-- entry: fix -->
