---
'@weasel-js/text': patch
---

`textToPath`, `textToPathsByPaint` and `textClusters` need outlines only for runs with a glyph that draws, so a lone soft hyphen or a blank no-break space in an atlas-only face no longer throws

<!-- entry: fix -->
