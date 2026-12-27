---
'@weasel-js/diagram': patch
---

A stage in the effect editor no longer moves to a place that would wire its pipeline into a loop.

`moveInChain` and `moveRunInChain` return `null` for such a move. A pipeline that already has a loop elsewhere still reorders.

<!-- entry: fix -->
