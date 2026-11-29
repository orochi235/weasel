---
'@weasel-js/renderer': patch
---

A pattern tile that cannot rasterize is no longer retried on every draw after its texture was evicted. It is tried again once a new `OffscreenCanvas` is installed.

<!-- entry: fix perf -->
