---
'@weasel-js/geom': patch
---

`PathBuilder.setOrigin` on a path that opens without a move keeps each corner on the anchor it was set on.

<!-- entry: fix visual -->
