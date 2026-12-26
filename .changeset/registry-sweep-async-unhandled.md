---
'@weasel-js/registry': patch
---

`sweepCoverageAsync` leaves no rejected write unhandled when a later write throws before the sweep awaits them

<!-- entry: fix -->
