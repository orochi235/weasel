---
'@weasel-js/geom': patch
---

`simplifyAnchorsAt` keeps a closed subpath's seam on its first anchor when a run that passes through it keeps that anchor, where the seam moved to the run's last anchor.

<!-- entry: fix -->
