---
'@weasel-js/svg': patch
---

`parseSvg` drops a `data-weasel-tile` pattern whose optional fields have the wrong types, so exporting it no longer throws.

<!-- entry: fix -->
