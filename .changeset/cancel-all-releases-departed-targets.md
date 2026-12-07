---
'@weasel-js/animator': patch
---

`cancelAll` lets go of the targets its cancels took voices off, rather than keeping each one until a frame that never comes.

<!-- entry: fix perf -->
