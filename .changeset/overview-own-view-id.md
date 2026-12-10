---
'@weasel-js/labkit': patch
---

Two `TrialOverview`s on one stage draw each other's crosshair. Each publishes its pointer under a view id of its own, which starts with `OVERVIEW_VIEW_ID`; unmounting one no longer clears another's pointer.

<!-- entry: fix -->
