---
'@weasel-js/diagram': patch
---

`layeredPlan` leaves an authored edge's route alone on every settling pass, and publishes no waypoints or label point for it, a level edge between pinned nodes included.

<!-- entry: fix -->
