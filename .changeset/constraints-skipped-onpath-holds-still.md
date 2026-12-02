---
'@weasel-js/geom': patch
---

In `constrainPathsEdit`, an anchor of a path the edit left alone stays put when its `onPath` constraint already failed before the edit, rather than giving way as freely as an edited path's anchors.

<!-- entry: fix -->
