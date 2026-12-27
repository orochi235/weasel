---
'@weasel-js/svg': patch
---

`@supports (line-height: normal)` and `(font-stretch: normal)` are false in an SVG, since the importer reads neither property.

<!-- entry: fix -->
