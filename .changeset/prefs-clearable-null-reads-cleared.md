---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
'@weasel-js/labkit': patch
---

A clearable setting stored as `null` loads as cleared rather than as its default, in a prefs store and in a lab's hydrated config.

<!-- entry: fix -->
