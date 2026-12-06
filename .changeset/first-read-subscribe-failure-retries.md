---
'@weasel-js/storage': patch
---

A record cache whose adapter throws while it starts hearing other writers keeps its first read pending and tries it again, rather than reporting its records read when they never landed.

<!-- entry: fix -->
