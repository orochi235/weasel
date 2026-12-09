---
'@weasel-js/pdf': patch
---

A glyph id from a custom font source past the embedded face's last glyph is drawn as an outline, rather than written as a code the face has no glyph for.

<!-- entry: fix visual -->
