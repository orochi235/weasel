---
"@weasel-js/core": minor
---

`ReachSource` takes an optional `dropped(id)`, which a reach tree calls with each node it stops holding, and with `null` when it builds from the whole scene or forgets every box, so a source keeping a table per node can drop its entries.

<!-- entry: api -->
