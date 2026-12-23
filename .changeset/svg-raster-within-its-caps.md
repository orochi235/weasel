---
"@weasel-js/renderer": patch
---

An SVG is never rasterized past 4096×4096 pixels, nor again at the size it already holds.

<!-- entry: fix perf -->
