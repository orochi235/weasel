---
'@weasel-js/geom': patch
---

A constraint solve no longer reports failure when anchors joined through a chain of `coincident` constraints meet.

A collapse that only a skipped `coincident` would join is reported.

<!-- entry: fix -->
