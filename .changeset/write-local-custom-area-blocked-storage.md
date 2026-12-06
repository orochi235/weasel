---
'@weasel-js/storage': patch
---

`writeLocal` with an area of its own writes to that area where the browser blocks site data, rather than returning false.

<!-- entry: fix -->
