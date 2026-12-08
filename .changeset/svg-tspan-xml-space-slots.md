---
'@weasel-js/svg': patch
---

`parseSvg` counts the glyphs an `x`, `y`, `dx`, `dy` or `rotate` list reaches in each nested `<tspan>`'s own `xml:space`, so a list over a tspan whose white space mode differs from its text's lands on the glyphs a browser places.

<!-- entry: fix visual -->
