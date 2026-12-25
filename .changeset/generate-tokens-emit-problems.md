---
'@weasel-js/theme': patch
---

`generateTokens` returns every reason `emitCss` would refuse its themes as a problem rather than throwing.

That includes sibling themes whose axis names differ only by case.

<!-- entry: fix -->
