---
'@weasel-js/ui': patch
---

`inferTokenType` calls an unclosed gradient, or one with text after it, such as `linear-gradient(red, blue) extra`, a string.

<!-- entry: fix -->
