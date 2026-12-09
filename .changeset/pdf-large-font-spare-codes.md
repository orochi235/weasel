---
'@weasel-js/pdf': patch
---

Text in a face with nearly 65,536 glyphs stays selectable when one glyph reads back as several texts, as long as any two-byte code is still free.

<!-- entry: fix -->
