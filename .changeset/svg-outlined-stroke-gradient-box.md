---
'@weasel-js/svg': patch
---

`serializeSvg` paints a stroke written as an outline with its box-relative gradient placed on the path's box, so the gradient lines up as the canvas draws it.

<!-- entry: fix visual data -->
