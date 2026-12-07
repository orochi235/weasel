---
'@weasel-js/ui': patch
---

A closed `Tooltip` given a positioned `portalContainer` leaves that container alone; the frame it places itself in is added only once it opens, and never during a render.

<!-- entry: fix -->
