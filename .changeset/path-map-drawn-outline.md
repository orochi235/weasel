---
'@weasel-js/geom': patch
---

`pathMapFor` compares the outlines two paths draw, so it finds the map a uniform scale makes of rounded corners, and refuses one that rounded corners or a path's implicit start do not follow.

<!-- entry: fix -->
