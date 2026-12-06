---
'@weasel-js/prefs': patch
---

Removing or renaming a label or a separator in the schema editor leaves an alias or a condition naming a setting under a dotted key that starts with the label's key, such as `data.width` beside a label keyed `data`.

<!-- entry: fix -->
