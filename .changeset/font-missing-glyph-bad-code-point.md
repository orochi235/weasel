---
'@weasel-js/font': patch
---

`resolveGlyph` returns null for a number that is not a code point, as it does for a missing one, rather than throwing a `RangeError` from its warning.

<!-- entry: fix -->
