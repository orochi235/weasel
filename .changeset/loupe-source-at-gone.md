---
'@weasel-js/loupe': patch
---

A loupe model's `sourceAt` answers the point itself once the surface reports the lens gone, and the model tears itself down, so an eyedropper no longer reads through a lens nobody can see.

<!-- entry: fix -->
