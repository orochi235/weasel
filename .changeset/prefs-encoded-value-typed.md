---
'@weasel-js/prefs-schema': patch
'@weasel-js/prefs': patch
---

A typed prefs store types a boolean or enum preference with an `encoding` by what the encoding stores, so its getter no longer promises a boolean or an option it does not return.

<!-- entry: fix -->
