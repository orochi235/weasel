---
'@weasel-js/renderer': patch
---

`warmPaintKinds` rejects when a kind's loader is disposed mid-load and nothing else registers the kind. It used to resolve with the kind missing.

<!-- entry: fix -->
