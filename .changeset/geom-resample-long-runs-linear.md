---
'@weasel-js/geom': patch
---

`resamplePath` takes time in proportion to a run's length, not its square: 12,000 joined segments take 60 ms, not 3 seconds.

<!-- entry: perf -->
