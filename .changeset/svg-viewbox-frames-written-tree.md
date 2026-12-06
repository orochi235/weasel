---
'@weasel-js/svg': patch
---

`serializeSvg`'s automatic `viewBox` frames what the document draws: a trimmed stroke by the span it strokes, and text written as outlines by its glyphs.

<!-- entry: fix data -->
