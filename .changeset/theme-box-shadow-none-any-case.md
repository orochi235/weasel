---
'@weasel-js/theme': patch
---

`parseBoxShadow` reads `None` or `NONE` as no shadow, as a browser does, instead of throwing.

<!-- entry: fix -->
