---
'@weasel-js/prefs-kernel': patch
---

A linear unit with `places` rounds its display number as its text does, so `toDisplay(1.005)` is `1.01` beside a format of `'1.01'`.

<!-- entry: fix -->
