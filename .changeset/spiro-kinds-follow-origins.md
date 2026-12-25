---
'@weasel-js/core': minor
'@weasel-js/geom': minor
'@weasel-js/path-tools': patch
---

Joining, reversing, or restarting spiro contours keeps each point's kind on that point, a left or right point trading sides where its contour turns around

`PathRepresentation.store` and `storeEditablePath` take the edit's tracked `origins`, and the commit and the drag preview pass them. `spiroContoursFromControl` and `respiro` take them too, and give each point the kind of the point it came from; without them they match as before. `anchorOriginsOf` now marks an anchor the edit made as `made`. A representation that implements `store` can read the new argument to follow its points through an edit.

<!-- entry: fix api -->
