---
'@weasel-js/labkit': patch
---

A canvas stack layer starts each paint with an empty path, so a stroke no longer redraws the shape the previous frame left in the path.

<!-- entry: fix -->
