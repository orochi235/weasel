---
"@weasel-js/renderer": patch
---

`meshBounds` leaves out a patch with a color that does not parse, as the bake does, so the patches that are drawn take the whole bitmap.

<!-- entry: fix visual -->
