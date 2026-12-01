---
'@weasel-js/geom': patch
---

`anchorSymmetry` answers `null` for a path whose segments do not map onto its own. An open path whose mirror image joins the same points in another order is no longer taken as symmetric.

<!-- entry: fix -->
