---
'@weasel-js/labkit': patch
---

A stored presentation whose records are read late applies its `seed` once they land: the stored trial stays when it was opened on the same seed, and a changed seed's trial replaces it.

<!-- entry: fix -->
