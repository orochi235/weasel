---
"@weasel-js/audio": patch
---

`AudioGraph.check` and `apply` accept a batch that reuses a def an earlier patch in it releases at once, such as removing a node with no edges and adding its def under a new id, as the methods called one by one do.

<!-- entry: fix -->
