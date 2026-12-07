---
'@weasel-js/svg': patch
---

`parseSvg` estimates a `<text>` width with no font to measure it at each tspan's own size, so its box and anchor fit text set larger or smaller than the text's size.

<!-- entry: fix visual -->
