---
'@weasel-js/font': patch
---

A variable font instance that turns off GPOS kerning no longer kerns by the default instance's pairs. Its legacy `kern` table, if any, kerns it instead, as it does an atlas baked with `gen:font` from a font whose GPOS kerns nothing.

<!-- entry: fix visual -->
