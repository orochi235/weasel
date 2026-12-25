---
"@weasel-js/audio": patch
---

`AudioGraph.check` and `apply` accept a batch reusing a def that an earlier patch in it releases at once.

Removing a node with no edges and adding its def under a new id is accepted in one batch, as the methods called one by one accept it.

<!-- entry: fix -->
