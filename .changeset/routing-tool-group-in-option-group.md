---
'@weasel-js/routing': patch
---

`toolOptionsPrefs` throws for a dotted tool id whose options would sit inside another tool's option group (`ink.brush` beside `ink`'s `brush` group) whichever tool is listed first.

<!-- entry: fix -->
