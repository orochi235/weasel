---
'@weasel-js/export': patch
---

A PNG export lets go of its WebGL2 context and pictures once the pixels are read back, so exports run in parallel no longer hold a context each while they encode

<!-- entry: fix perf -->
