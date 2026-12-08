---
'@weasel-js/renderer': patch
---

A new mesh drawn more than once in its first frame shares one upload that is freed at frame end, rather than taking a persistent upload that waits on garbage collection.

<!-- entry: fix perf -->
