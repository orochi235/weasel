---
'@weasel-js/paint': patch
'@weasel-js/core': patch
---

A gradient interpolated into one that blends in another color space moves smoothly, where its colors jumped halfway.

Between the two ends the result holds more stops than either, and blends in sRGB.

<!-- entry: fix visual -->
