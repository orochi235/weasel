---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A prefs condition comparing against `Infinity` or `NaN` is malformed, and `checkPrefConditions` reports it, since JSON would write the number as `null` and change what the condition means.

<!-- entry: fix -->
