---
'@weasel-js/theme': patch
---

`generateTokens` returns as a problem every reason `emitCss` would refuse its themes, such as sibling themes whose axis names differ only by case, rather than throwing.

<!-- entry: fix -->
