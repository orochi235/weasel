---
'@weasel-js/svg': patch
---

`parseSvg` drops a `data-weasel-tile` pattern whose optional fields are not of their types, with a warning, so exporting the result no longer throws.

<!-- entry: fix -->
