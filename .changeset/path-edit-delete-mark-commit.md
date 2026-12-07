---
'@weasel-js/core': minor
---

`PathEditExtension.deleteMark` takes an optional fourth argument, a `PathEditCommit`, that commits a path as an edit every extension finishes, other nodes it moves included.

Path edit passes it when deleting the selected mark; an extension whose deletion changes more than its own node commits through it rather than through `store`.

<!-- entry: api -->
