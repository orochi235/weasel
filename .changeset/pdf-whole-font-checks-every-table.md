---
'@weasel-js/pdf': patch
---

With `subsetFonts: false`, a TrueType face with any table lying past the end of its file draws its text as outlines and reports the face, rather than embedding the damaged font whole.

<!-- entry: fix -->
