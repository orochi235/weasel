---
'@weasel-js/prefs-schema': patch
---

`pref.number`, `pref.enum`, and `pref.ramp` refuse a `clearable` option and leave it off the leaf, which always has a default

<!-- entry: fix -->
