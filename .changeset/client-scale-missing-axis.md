---
'@weasel-js/gestures': patch
---

`clientScaleOf` given a rect without a `width` or `height` reads that axis as unscaled, rather than as a scale of 0 that turned client-to-layout conversions into `Infinity`.

<!-- entry: fix -->
