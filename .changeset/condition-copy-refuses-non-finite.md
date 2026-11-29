---
'@weasel-js/prefs-editor': patch
---

`PrefConditionEditor`'s Copy leaves the clipboard alone for a condition holding `Infinity` or `NaN`, which JSON cannot write, and says so.

<!-- entry: fix -->
