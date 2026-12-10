---
'@weasel-js/geom': patch
---

`rotatePathAbout` keeps a narrow rect's width when it is rotated, where its corners used to be stored before the turn and could round onto each other.

<!-- entry: fix -->
