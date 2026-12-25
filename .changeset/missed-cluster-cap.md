---
"@weasel-js/font": patch
---

A canvas face remembers at most 256 grapheme clusters it found no color glyph for, so text cycling through unsupported emoji no longer grows memory without bound.

<!-- entry: fix -->
