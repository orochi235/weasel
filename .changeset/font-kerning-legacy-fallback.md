---
'@weasel-js/font': patch
---

A variable font instance that turns off GPOS kerning no longer kerns by the default instance's pairs. An atlas baked with `gen:font` from a font with no readable GPOS kerning takes its pairs from the legacy `kern` table alone.

<!-- entry: fix visual -->
