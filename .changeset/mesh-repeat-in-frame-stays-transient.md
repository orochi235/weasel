---
'@weasel-js/renderer': patch
---

A new mesh drawn twice in its first frame shares one upload freed at frame end, rather than one that waits on garbage collection.

<!-- entry: fix perf -->
