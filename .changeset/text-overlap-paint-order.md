---
"@weasel-js/font": minor
"@weasel-js/text": patch
---

Overlapping letters in different colors stack in reading order, where a letter could be drawn beneath the one before it.

`paintRuns` can now return two groups with the same face and paint. `glyphQuadMargin(source, font)` is new in
`@weasel-js/font`: the blank border, in texels, around a glyph in its atlas rectangle.

<!-- entry: fix api visual -->
