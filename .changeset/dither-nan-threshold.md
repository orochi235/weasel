---
'@weasel-js/dither': patch
---

`ditherPixels` and the `dither` effect throw a RangeError for a NaN threshold, rather than returning a blank mask.

<!-- entry: fix -->
