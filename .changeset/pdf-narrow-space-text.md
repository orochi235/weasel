---
'@weasel-js/pdf': patch
---

PDF text keeps narrow no-break spaces and the other Unicode space separators as text where the face has a glyph for them, so copying and searching find the original text.

<!-- entry: fix -->
