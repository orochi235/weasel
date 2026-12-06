---
'@weasel-js/geom': patch
---

A curved join from `joinSubpathEnds` leaves an end along its last handle however short that handle is, rather than falling back to a control farther away.

<!-- entry: fix -->
