---
'@weasel-js/geom': patch
---

`constrainPathEdit` and `constrainPathsEdit` no longer treat a handle that only moved with its anchor as dragged when storing the path rounds it, so a `tangent` still turns it freely.

<!-- entry: fix -->
