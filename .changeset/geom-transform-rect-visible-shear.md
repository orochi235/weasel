---
'@weasel-js/geom': patch
---

`transformPath` turns a rect into a polygon under a shear or rotation whose term is tiny but moves the rect's edges visibly across its extent, as a skewed pose's frame of a very tall or wide rect can.

<!-- entry: fix -->
