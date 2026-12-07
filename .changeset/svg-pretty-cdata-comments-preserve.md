---
'@weasel-js/svg': patch
---

`serializeSvg` with `pretty` keeps a CDATA section, a comment, and an element under `xml:space="preserve"` exactly as the compact output writes them.

<!-- entry: fix data -->
