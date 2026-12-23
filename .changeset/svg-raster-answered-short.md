---
"@weasel-js/renderer": patch
---

An SVG whose image loader returns a smaller raster than it was asked for is tracked at the size it got, so later draws grow and shrink it from there.

<!-- entry: fix -->
