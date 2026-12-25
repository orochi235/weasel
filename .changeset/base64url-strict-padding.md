---
'@weasel-js/labkit': patch
---

`fromBase64url` refuses padding that does not complete the last group of four, such as `YQ=` or `YQ===`

<!-- entry: fix -->
