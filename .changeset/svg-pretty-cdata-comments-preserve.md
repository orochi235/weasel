---
'@weasel-js/svg': patch
---

`serializeSvg` with `pretty` keeps CDATA, comments, and `xml:space="preserve"` content as the compact output writes them.

<!-- entry: fix data -->
