---
"@weasel-js/svg": patch
---

A no-break space in imported SVG text counts as a glyph: it settles the first line's baseline and takes its place in `x`, `y`, `dx`, and `dy` lists.

<!-- entry: fix visual -->
