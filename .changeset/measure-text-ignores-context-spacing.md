---
'@weasel-js/text': patch
---

`measureText` and `measuredWidth` add only the style's letter spacing, even on a context whose own `letterSpacing` is set.

<!-- entry: fix -->
