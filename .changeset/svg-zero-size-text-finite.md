---
'@weasel-js/svg': patch
---

`parseSvg` reads a `<text font-size="0">` holding sized tspans at its first tspan's size, its unsized text at a scale of 0, so a tspan's shift in px no longer imports as an infinite number.

<!-- entry: fix -->
