---
'@weasel-js/prefs': patch
---

Removing or renaming a label keeps the aliases and conditions of a setting whose dotted key starts with the label's key. An alias of `data.width` survives the label `data`.

<!-- entry: fix -->
