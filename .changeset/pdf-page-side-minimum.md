---
'@weasel-js/pdf': patch
---

`writePdf` refuses a page side under 0.0001, as its error and documentation say, rather than accepting one that rounds up to it.

<!-- entry: fix -->
