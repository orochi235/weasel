---
"@weasel-js/renderer": patch
---

An SVG drawn past its natural size is never rasterized over the 4096×4096-pixel ceiling, and one already at its limit is not rasterized again at the same size.

<!-- entry: fix perf -->
