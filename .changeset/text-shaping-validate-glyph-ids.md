---
'@weasel-js/text-shaping': patch
---

`glyphD` returns null for glyph IDs outside the face and throws a RangeError for non-integer IDs.

<!-- entry: fix -->
