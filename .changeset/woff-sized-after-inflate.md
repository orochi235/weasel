---
'@weasel-js/font': patch
---

A damaged WOFF whose tables record far more bytes than they decompress to is refused without first reserving the memory those recorded lengths claim.

<!-- entry: fix -->
