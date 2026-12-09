---
'@weasel-js/font': patch
---

`resolveGlyph` returns null for a number that is not a code point, rather than throwing a `RangeError` from its warning.

<!-- entry: fix -->
