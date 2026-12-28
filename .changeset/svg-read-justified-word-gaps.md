---
"@weasel-js/svg": patch
---

Justified text weasel wrote to SVG reads back without letter spacing in the gaps between its words.

With its face loaded, `parseSvg` measured where each word of a justified line had been placed and spaced the glyph
before it to match, so the text no longer justified itself at another width.

<!-- entry: fix behavior -->
