---
'@weasel-js/geom': patch
---

`editAnchorSetTracked` gives a moved subpath start that no moveto stored, after a `Z`, the weight of the point it started on rather than its neighbor's.

<!-- entry: fix -->
