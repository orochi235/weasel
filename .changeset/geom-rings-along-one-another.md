---
"@weasel-js/geom": patch
---

`ringsToPath` joins shapes whose edges run along one another without throwing, and in time that grows far slower with how many overlap.

<!-- entry: fix perf -->
