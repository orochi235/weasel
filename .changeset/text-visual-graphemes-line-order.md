---
'@weasel-js/text': patch
---

`visualGraphemes` keeps a zero-width space in its place when a bidi engine is registered, and ignores a position a replacement engine names past the text, as layout does.

<!-- entry: fix -->
