---
'@weasel-js/svg': patch
---

The baked copies of an imported mark that clips its children are drawn where they lie outside its outline.

The mark then opens unclipped, with its children in a clipping group beside the copies.

<!-- entry: fix visual -->
