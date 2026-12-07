---
'@weasel-js/ui': patch
---

A `TokenPanel` value with a decimal point and no digit after it, such as `1.px`, edits as text rather than as a number, and `inferTokenType` calls it a string.

<!-- entry: fix -->
