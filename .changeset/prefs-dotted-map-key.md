---
'@weasel-js/prefs-schema': patch
---

`prefStatusAt` and a condition reading a map entry take a map key holding a dot (`regions.us.east.on`) as the whole key where the rest of the path names a field of the map's item, so the field answers by its own conditions.

<!-- entry: fix -->
