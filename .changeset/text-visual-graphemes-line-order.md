---
'@weasel-js/text': patch
---

`visualGraphemes` keeps a zero-width space when a bidi engine is registered. It also ignores an engine's position past the text, as layout does.

<!-- entry: fix -->
