---
'@weasel-js/geom': patch
---

`conflictingConstraints` is documented as answering a minimal conflict, one where dropping any member lets the rest hold, rather than the smallest

The deletion filter keeps later constraints in preference to earlier ones, so a conflict with fewer members may exist elsewhere in the group.

<!-- entry: fix -->
