---
'@weasel-js/geom': patch
---

`deleteAnchorsAt` on an open path's end anchor drops the new end's control from the removed segment, so the anchor fields no longer show a handle that saving would drop.

<!-- entry: fix -->
