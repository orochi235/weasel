---
'@weasel-js/svg': patch
---

`parseSvg` keeps a text's slightly uneven scale, such as `scale(2 2.0002)`, as the node's transform, so its glyphs stretch with its box.

<!-- entry: fix visual -->
