---
'@weasel-js/editing': patch
---

A geometry projection called by a resize that flips a node receives, as `change.to`, the normalized pose the resize commits beside its data, rather than the signed one.

<!-- entry: fix -->
