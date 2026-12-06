---
'@weasel-js/svg': patch
---

`parseSvg` gives white space SVG collapses no place in a nested `<tspan>`'s position and rotation lists, so each glyph takes the value meant for it.

<!-- entry: fix visual -->
