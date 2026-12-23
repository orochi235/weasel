---
'@weasel-js/registry': patch
'@weasel-js/font': patch
---

`cssString` and `cssFamilyName` write U+0000 as U+FFFD, the character CSS reads it as.

<!-- entry: fix -->
