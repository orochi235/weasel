---
'@weasel-js/gestures': patch
---

`clientScaleOf` reads an axis its given rect leaves out as unscaled. It used to read it as a scale of 0, which turned conversions into `Infinity`.

<!-- entry: fix -->
