---
'@weasel-js/svg': patch
---

`serializeSvg` writes a hidden node whose `decorate.attrsOf` sets `display` with that one `display`, so the document parses.

<!-- entry: fix data -->
