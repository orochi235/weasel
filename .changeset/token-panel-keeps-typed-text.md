---
'@weasel-js/ui': patch
---

A `TokenPanel` text field keeps the text being typed when the consumer normalizes each value it writes, so a trailing space or a font stack's comma can be typed.

The field shows the token's value again on blur, or as soon as the value changes from elsewhere.

<!-- entry: fix -->
