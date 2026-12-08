---
'@weasel-js/font': patch
---

`warmFonts` given a weight an atlas face of another weight draws waits on that face's outline, which shapes the text, rather than on the outline registered for the weight asked for.

<!-- entry: fix -->
