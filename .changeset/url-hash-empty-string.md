---
'@weasel-js/storage': patch
---

`decodeUrlHash` reads an empty fragment as the empty string, so `encodeUrlHash('')` round-trips instead of reading back as `null`.

<!-- entry: fix -->
