---
'@weasel-js/storage': patch
---

`downloadBlob` cuts a name longer than 239 bytes of UTF-8 to fit, between whole characters and before its extension.

<!-- entry: fix -->
