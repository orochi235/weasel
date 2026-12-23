---
'@weasel-js/path-tools': patch
---

Constraint conflicts are found on a path far from the origin

`constraintConflictsOf`, `setConstraints`, and the marks allow for the rounding in the coordinates a path stores rather
than in where it lies, as constraint links do.

<!-- entry: fix -->
