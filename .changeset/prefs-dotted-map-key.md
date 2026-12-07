---
'@weasel-js/prefs-schema': patch
---

`prefStatusAt` reads a map key that holds a dot (`regions.us.east.on`) as the whole key. It takes the longest key whose rest names a field of the item, so that field answers by its own conditions.

<!-- entry: fix -->
