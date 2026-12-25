---
"@weasel-js/pdf": patch
---

PDF export draws text as outlines, rather than embedding the face, when a TrueType face has a composite glyph built from itself, directly or through other composites.

<!-- entry: fix -->
