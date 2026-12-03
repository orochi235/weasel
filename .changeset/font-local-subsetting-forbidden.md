---
'@weasel-js/font': minor
'@weasel-js/pdf': patch
---

A PDF embeds a font whose OS/2 `fsType` forbids subsetting whole, and `FaceEmbedding` reports it as `subsettable: false`.

<!-- entry: fix api -->
