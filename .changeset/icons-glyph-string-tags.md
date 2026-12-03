---
'@weasel-js/icons': patch
---

The icon registry refuses a glyph whose tags are not all strings, with a `TypeError`, whether it comes in a table or through `override`.

<!-- entry: fix -->
