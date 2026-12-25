---
'@weasel-js/diagram': patch
---

`simplexRanks`, and so the layered layout, works out network simplex cut values in one pass per round, so a large diagram ranks in time linear in its edges per round rather than quadratic.

<!-- entry: perf -->
