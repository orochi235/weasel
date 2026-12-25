---
"@weasel-js/font": minor
---

`@weasel-js/font/sfnt` exports `readGlyphs`, the reader of a TrueType face's `glyf` records into points and components, with its `Glyph`, `GlyphReader`, `Points`, `Component`, and `Bounds` types.

A glyph it reads as `null` is malformed: its record runs past its end, its contours are out of order, or its flags repeat past its last point.

<!-- entry: api -->
