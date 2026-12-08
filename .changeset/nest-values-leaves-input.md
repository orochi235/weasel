---
'@weasel-js/prefs-schema': patch
---

`nestPrefValues` no longer changes the objects it is given: a path under a value it put in, as `'panel.zoom'` under `panel`, is written in a copy of that value, and a frozen value no longer throws.

<!-- entry: fix -->
