---
'@weasel-js/renderer': patch
---

A glyph page whose texture fails to allocate claims nothing, so a later upload under its id makes the texture afresh.

<!-- entry: fix -->
