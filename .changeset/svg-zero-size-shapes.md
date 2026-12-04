---
'@weasel-js/svg': patch
---

A `<rect>`, `<circle>`, or `<ellipse>` whose width, height, or radius is zero or negative now imports as nothing, as SVG draws it, unless SMIL animates that size.

<!-- entry: fix -->
