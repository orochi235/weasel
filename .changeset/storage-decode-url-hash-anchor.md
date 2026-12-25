---
'@weasel-js/storage': patch
---

`decodeUrlHash` returns `null` for an ordinary anchor such as `home` that happens to be valid base64, rather than garbled text.

<!-- entry: fix -->
