---
'@weasel-js/text': patch
---

`textLineBoxes` keeps a box for a line whose letter spacing takes back its glyphs' advance, covering the glyphs it paints.

A line that paints nothing, and only such a line, counts as blank.

<!-- entry: fix -->
