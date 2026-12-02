---
'@weasel-js/geom': patch
---

A constraint solve no longer reports failure when anchors it joins through a chain of `coincident` constraints meet, and it no longer excuses a collapse a skipped `coincident` names.

<!-- entry: fix -->
