---
'@weasel-js/core': minor
---

A derivation that reads a derived node from another scene gets its pose and path even when that node shares an id with one being derived. `resolveDerivedPath` takes the scene or lookup the node is read from as an optional fifth argument for this.

<!-- entry: fix api -->
