---
'@weasel-js/core': minor
---

A `ReachDamage` callback receives the source's tags for each node's box as a third argument, as they were when that box was read.

A box reported as it was before a change carries the tags it had then, so a consumer can route it by the layer the node was on rather than the one it moved to.

<!-- entry: api -->
