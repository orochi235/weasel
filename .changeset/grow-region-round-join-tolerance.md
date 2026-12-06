---
'@weasel-js/geom': patch
---

`growRegion`'s round corners stay within its `tolerance` of the true circle at any distance, cut into more curves where one per quarter turn would stray.

<!-- entry: fix visual -->
