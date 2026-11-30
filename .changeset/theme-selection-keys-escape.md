---
'@weasel-js/theme': patch
---

Two axis selections whose values contain `,` or `=` no longer share a key, so baking, token prefs, and a DTCG export's override layers keep each selection's tokens apart. Such values are written with a backslash before each `\`, `,`, and `=`; every other key reads as before.

<!-- entry: fix data -->
