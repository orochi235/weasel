---
'@weasel-js/theme': patch
---

A theme prefs form keeps rendering while a text token holds a reference to a token that does not exist, or one that loops

`themeFromPrefs` leaves such a pin out at the selections where it cannot be followed, and warns once in development; `themePrefsPins` still reports it.

<!-- entry: fix -->
