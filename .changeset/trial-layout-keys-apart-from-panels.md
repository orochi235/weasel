---
'@weasel-js/labkit': patch
---

A trial whose id begins `lk-panel-` or `lk-trial-` keeps its stored extent under its node id, so it no longer shares one with an undocked panel; every other trial's layout reads as before.

<!-- entry: fix data -->
