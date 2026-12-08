---
'@weasel-js/renderer': patch
---

An open `holdImageBitmaps` hold no longer keeps every bitmap the image cache evicts in the meantime, so decoded memory stays within the cache's budget while an export waits; a bitmap a held draw command still references stays open as before.

<!-- entry: fix perf -->
