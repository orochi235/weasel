---
'@weasel-js/core': patch
---

A contribution requirement with a number after a wildcard, such as `core: '1.x.7'`, is reported as an invalid range, as npm reads it, rather than passing as `1.x`.

<!-- entry: fix -->
