---
'@weasel-js/svg': patch
---

`serializeSvg` keeps a node's own id when `decorate.attrsOf` returns another, and warns, so references to the node still resolve.

<!-- entry: fix data behavior -->
