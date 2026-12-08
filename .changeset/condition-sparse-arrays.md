---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A prefs condition whose `all`, `any`, or `in` array has a hole is malformed, and `checkPrefConditions` reports the missing part.

<!-- entry: fix -->
