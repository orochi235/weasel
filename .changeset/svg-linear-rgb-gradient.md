---
'@weasel-js/svg': patch
---

A gradient blended in `'srgb-linear'` is written with `color-interpolation="linearRGB"`, so other SVG viewers blend it the same way, and a plain SVG `linearRGB` gradient imports as `'srgb-linear'` without a warning.

<!-- entry: fix data visual -->
