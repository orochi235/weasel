---
'@weasel-js/svg': patch
---

With a `textLayout`, the automatic `viewBox` of SVG export takes in glyph ink past the line box, such as a slanted glyph's overhang, wherever the face's outlines are loaded.

<!-- entry: fix -->
