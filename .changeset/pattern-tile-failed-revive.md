---
'@weasel-js/renderer': patch
---

A pattern tile that cannot rasterize is no longer retried on every draw when its texture was evicted; it is tried again once a new `OffscreenCanvas` is installed.

<!-- entry: fix perf -->
