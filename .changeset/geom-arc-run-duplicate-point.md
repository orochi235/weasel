---
'@weasel-js/geom': patch
---

`resamplePath` keeps the direction of travel at a duplicated point on a run's end, rather than reading it as no direction at all.

<!-- entry: fix -->
