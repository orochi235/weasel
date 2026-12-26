---
"@weasel-js/menu": major
---

Keeping a captured value row no longer keeps every row it was redrawn as in memory

Reads and writes through it no longer walk the chain of redraws either.

<!-- entry: fix perf -->
