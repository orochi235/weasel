---
'@weasel-js/labkit': patch
---

`<Persistence>` keeps showing its `fallback` while a first read of storage that failed is retried, so a control never shows or saves over its initial value before the stored one arrives.

<!-- entry: fix -->
