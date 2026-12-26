---
'@weasel-js/audio': patch
---

Freeing another engine's sound no longer makes a later play of it warn that it was freed: it still warns that this engine never loaded it.

<!-- entry: fix -->
