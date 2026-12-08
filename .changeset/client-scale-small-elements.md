---
'@weasel-js/gestures': patch
---

`clientScaleOf` reads a slight scale on a small element, such as a 10 px element under `scale(1.04)`, rather than rounding it to 1, so client-to-layout conversions on small elements land where the pointer is.

<!-- entry: fix -->
