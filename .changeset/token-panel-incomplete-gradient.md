---
'@weasel-js/ui': patch
---

`inferTokenType` calls a gradient that does not close, or has text after it, such as `linear-gradient(red, blue) extra`, a string rather than a gradient.

<!-- entry: fix -->
