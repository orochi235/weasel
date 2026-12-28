---
'@weasel-js/svg': patch
---

A gradient with stops past 0 or 1 exports the same colors in every blend space, and one that also has a `var()` color no longer stops the export.

<!-- entry: fix data -->
