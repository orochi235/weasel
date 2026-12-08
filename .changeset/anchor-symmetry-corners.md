---
'@weasel-js/geom': patch
---

`anchorSymmetry` answers `null` for a path whose corner cuts do not mirror, such as a square rounded at one top corner and sharp at the other, so edits to it are no longer mirrored.

<!-- entry: fix -->
