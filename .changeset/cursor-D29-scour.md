---
'@weasel-js/cursor': patch
---

`bakeCursor` throws for a cursor whose halo padding makes its image too large for the browser, instead of returning one the browser drops.

<!-- entry: fix -->
