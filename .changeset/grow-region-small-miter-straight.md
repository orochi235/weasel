---
'@weasel-js/geom': patch
---

`growRegion` by less than its `tolerance` keeps straight sides straight, meeting them at their miter rather than pulling one end across the corner.

<!-- entry: fix visual -->
