---
'@weasel-js/geom': patch
---

`resolveSnap` finds the move nearest the pointer on screen, so in a view that scales x and y apart a guide within reach on screen snaps rather than being judged by its nearest point in world units.

<!-- entry: fix -->
