---
'@weasel-js/font': patch
---

`warmFonts` waits on the outline of the atlas face that draws a weight, which shapes its text, not the weight asked for.

<!-- entry: fix -->
