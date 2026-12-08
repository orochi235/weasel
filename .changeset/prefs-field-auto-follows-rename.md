---
'@weasel-js/prefs': patch
---

Renaming or moving a setting in the schema editor updates a `field` leaf that names it in its auto value or in its per-option values, as it already did the leaf's default.

<!-- entry: fix -->
