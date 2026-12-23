---
"@weasel-js/renderer": patch
---

An SVG whose image loader returns a smaller raster than asked is tracked at the size it got. Later draws grow and shrink it from there.

<!-- entry: fix -->
