---
'@weasel-js/svg': patch
---

SVG import breaks a line at a `<tspan>` that moves to a new baseline where the `<text>`'s own `x` list places its first glyph, as it does for a tspan with its own `x`.

<!-- entry: fix -->
