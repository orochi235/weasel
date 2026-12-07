---
'@weasel-js/svg': patch
---

`svgClipBinder`'s transform targets keep an edit made to a node after binding, such as a resize, when they commit.

<!-- entry: fix -->
