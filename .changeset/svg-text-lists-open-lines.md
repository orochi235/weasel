---
'@weasel-js/svg': patch
---

An SVG text's own `x` and `y` lists import the same whether or not its glyphs sit in a plain `<tspan>`. A glyph they send down and back to the start of its line opens a new line, and one they place anywhere else stays on its line, moved off it.

<!-- entry: fix visual behavior -->
