---
'@weasel-js/geom': patch
---

`bendAlongPath` keeps a shape within its tolerance round a sharp spine corner: the outer side meets in a miter and the inner side is cut back to where its legs cross.

<!-- entry: fix visual -->
