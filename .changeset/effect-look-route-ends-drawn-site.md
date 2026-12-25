---
"@weasel-js/diagram": patch
---

A route drawn under rack or lanes holds only while its wire starts and ends at the port sites it was drawn from.

`wireEnds` answers the first and last points of the edge's drawn path rather than each port's first site; ask it of the look's own drawing, before `applyLookRoutes`.

<!-- entry: fix -->
