---
'@weasel-js/svg': patch
---

`svgClipBinder` scales a group's animated stroke width, dashes, and dash offset on a child that is not animated itself by the transform its import baked into that child, as its static stroke was scaled.

<!-- entry: fix visual -->
