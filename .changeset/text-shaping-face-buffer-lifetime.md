---
'@weasel-js/text-shaping': patch
---

Font bytes passed to the shaper stay unchanged for the lifetime of their buffer. Pass a fresh buffer when the font changes.

<!-- entry: fix -->
