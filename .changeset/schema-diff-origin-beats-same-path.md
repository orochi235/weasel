---
'@weasel-js/prefs': patch
---

`diffSchemas`, `pairNodes`, and the Bundles export pair a node with the one its tracked origin names, even where a new node now sits at that origin's path, so a bundle renamed and replaced by a new one under its old key exports as a rename and a create.

<!-- entry: fix -->
