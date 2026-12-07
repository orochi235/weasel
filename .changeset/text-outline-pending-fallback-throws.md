---
'@weasel-js/text': patch
---

`textToPath` throws for a character a fallback face with no outlines draws from the first call, before that face's glyph has baked, rather than returning the path without it.

<!-- entry: fix -->
