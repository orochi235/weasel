---
"@weasel-js/core": major
---

Custom level-of-detail states supply the folded nodes used for picking.

Implement `skipping()` on custom `LodState` adapters. Yield each folded node ID with its rung, or return an empty iterable if no nodes are folded.

<!-- entry: rank=10 breaking -->
