---
"@weasel-js/core": patch
---

`pathFromParts` keeps each open part's own `openFill` in the combined path

Picking, measuring, and bounds read each part's open contours by that part's policy.

<!-- entry: fix -->
