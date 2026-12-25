---
'@weasel-js/core': minor
'@weasel-js/path-tools': patch
---

A path-edit drag that adds or removes anchors, such as Sand, previews stroke widths, vertex colors, a skin, and constraints renumbered as its release commits them

`EditAnchorsDep` takes an optional `editedShapes(id, worldPath, origins?)`, answering what committing a frame would store for each node it writes, read from the same ops `editOps` makes. The edit preview shows it when the dep answers it.

<!-- entry: fix api -->
