---
'@weasel-js/geom': patch
---

`solveConstraints` returns at once, without building its normal equations, when every constraint already holds, so many satisfied constraints sharing one anchor no longer cost memory that grows as the square of their count.

<!-- entry: perf -->
