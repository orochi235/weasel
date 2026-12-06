---
'@weasel-js/geom': patch
---

`simplifyPath` and `warpPath` find a longer stretch one curve holds past a shorter one that fails, so a run that doubles back can refit with fewer anchors.

<!-- entry: fix -->
