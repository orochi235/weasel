---
'@weasel-js/gestures': patch
---

`clientScaleOf` reads a slight scale on a small element, such as a 10 px element under `scale(1.04)`. It used to round it to 1, so conversions there missed the pointer.

<!-- entry: fix -->
