---
'@weasel-js/svg': patch
---

`serializeSvg` escapes `]]>` in `decorate.style`, so a stylesheet holding it no longer makes the document malformed.

<!-- entry: fix data -->
