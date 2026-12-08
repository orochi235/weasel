---
'@weasel-js/stroke': patch
---

`strokeToPath`, and with it `offsetPath` and Outline Stroke, outlines a hand-drawn stroke five to seven times faster, and a very wide one somewhat faster. The region is the same; its points are no longer rounded to float32, so saved outlines differ in their last digits.

<!-- entry: perf data -->
