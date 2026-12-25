---
"@weasel-js/font": major
---

An atlas whose `faceMetrics` block, or one of its entries, is an array is rejected as malformed rather than read as having no metrics.

An atlas JSON that wrote `"faceMetrics": []` registered before and now throws: leave the block out instead.

<!-- entry: breaking fix -->
