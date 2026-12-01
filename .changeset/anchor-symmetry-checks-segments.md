---
'@weasel-js/geom': patch
---

`anchorSymmetry` answers `null` for a path whose anchors and handles map onto each other but whose segments do not, such as an open path whose mirror image joins its anchors in another order.

<!-- entry: fix -->
