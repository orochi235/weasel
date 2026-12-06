---
'@weasel-js/svg': patch
---

`parseSvg` imports a SMIL or CSS animation of a shape's length written in percentages or units, such as a `to` animation of a `width="50%"` rect, reading each value as the shape reads it.

<!-- entry: fix -->
