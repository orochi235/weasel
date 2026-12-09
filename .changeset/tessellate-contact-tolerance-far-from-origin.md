---
'@weasel-js/geom': patch
---

`tessellate` keeps a thin shape far from the origin filled when other outlines of the same path touch, where it used to drop it.

<!-- entry: fix visual -->
