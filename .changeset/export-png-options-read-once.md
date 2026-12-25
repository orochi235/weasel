---
'@weasel-js/export': patch
---

`exportRegionPng` reads its options when called, so changing a reused options object for the next export leaves one in flight at its own scale

<!-- entry: fix -->
