---
'@weasel-js/geom': patch
---

`resolveSnap` measures a bounded candidate's span tolerance in world units, so a long direction no longer lets a snap pass the segment's end.

<!-- entry: fix -->
