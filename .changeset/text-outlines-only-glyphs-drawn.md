---
'@weasel-js/text': patch
---

`textToPath`, `textToPathsByPaint`, and `textClusters` ask for outlines only from runs that set a glyph in what they return, so an empty run, or a line `textClusters` drops, in a face with none no longer throws.

<!-- entry: fix -->
