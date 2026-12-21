---
'@weasel-js/core': patch
---

Changing the side or point count of a polygon or star whose outline was left open, or had a corner cut, no longer regenerates it as the closed shape

Such a path no longer matches its generator, so the shape is plain geometry.

<!-- entry: fix -->
