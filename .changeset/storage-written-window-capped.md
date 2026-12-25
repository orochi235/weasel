---
'@weasel-js/storage': major
---

A record cache opened with `retryMaxMs: Infinity` forgets a record it wrote 30 s after the write lands, so its memory stays bounded and a later change heard for that record is taken without reading storage back.

<!-- entry: fix -->
